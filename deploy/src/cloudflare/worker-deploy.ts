/**
 * Create a Worker that serves static assets
 *
 * Docs:
 * - https://developers.cloudflare.com/workers/static-assets/direct-upload
 */
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { isDeepStrictEqual } from 'node:util'

import Cloudflare, { type Uploadable } from 'cloudflare'
import pMap from 'p-map'
import { pick } from 'radashi'

import { objectify } from '@vocawiki/utils/array'
import type { Base64String } from '@vocawiki/utils/string'

import { getCfDeployConfig } from '../config'
import type { AssetsState } from '../types'
import { assetPaths, type AssetPaths } from './assets'
import * as headerFile from './header-file'
import type { CfAssetManifest, CfManifestFileInfo, CfUploadPayload } from './types'
import {
	getFilesWillBeObsoleteAfterDeploy,
	fetchObsoleteFile,
	getCfFileHash,
	getMimeFromExtension,
} from './utils'

// oxlint-disable-next-line max-lines-per-function
export async function deployWorker({
	client,
	previousAssetsState,
	dryRun,
}: {
	previousAssetsState: AssetsState
} & (
	| {
			client: Cloudflare
			dryRun?: false
	  }
	| {
			client?: never
			dryRun: true
	  }
)): Promise<AssetsState> {
	console.log('🚀 Starting Worker creation and deployment with static assets...')

	console.log('📝 Creating asset manifest...')
	const { cfManifest, hashToFileInfo, newAssetsState } = await createCfManifest(assetPaths, {
		previousAssetsState,
	})
	const assetsChanged = !isDeepStrictEqual(newAssetsState, previousAssetsState)

	if (dryRun) {
		console.log(
			assetsChanged
				? `🧪 Dry run：资产有变化，将部署Worker（manifest共${Object.keys(cfManifest).length}个文件）`
				: '资产没有变化，将跳过Worker部署',
		)
		return newAssetsState
	}

	if (!assetsChanged) {
		console.log('资产没有变化，跳过Worker部署')
		return newAssetsState
	}

	const config = getCfDeployConfig()

	let worker
	try {
		worker = await client.workers.beta.workers.get(config.workerName, {
			account_id: config.accountId,
		})
		console.log(`♻️  Worker ${config.workerName} already exists. Using it.`)
	} catch (error) {
		if (!(error instanceof Cloudflare.NotFoundError)) {
			throw error
		}
		console.log(`✏️  Creating Worker ${config.workerName}...`)
		worker = await client.workers.beta.workers.create({
			account_id: config.accountId,
			name: config.workerName,
			subdomain: {
				enabled: config.subdomain !== undefined,
			},
			observability: {
				enabled: true,
			},
		})
	}

	console.log(`⚙️  Worker id: ${worker.id}`)
	console.log('🔄 Starting asset upload session...')

	const uploadResponse = await client.workers.scripts.assets.upload.create(config.workerName, {
		account_id: config.accountId,
		manifest: cfManifest,
	})

	const { buckets, jwt: uploadJwt } = uploadResponse

	if (!(uploadJwt && buckets)) {
		throw new Error('Failed to start asset upload session')
	}

	let completionJwt: string

	if (buckets.length === 0) {
		console.log('✅ No new assets to upload!')
		// Use the initial upload JWT as completion JWT when no uploads are needed
		completionJwt = uploadJwt
	} else {
		const payloadsGenerator = generateUploadPayloads(buckets, hashToFileInfo)

		completionJwt = await uploadAssets(client, payloadsGenerator, {
			totalPayloads: buckets.length,
			uploadJwt,
			accountId: config.accountId,
		})
	}

	console.log('✏️  Creating Worker version...')

	// Create a new version with assets
	const version = await client.workers.beta.workers.versions.create(worker.id, {
		account_id: config.accountId,
		compatibility_date: config.compatibilityDate,
		modules: [
			{
				name: '_headers',
				content_type: 'text/plain',
				content_base64: headerFile.base64,
			},
		],
		assets: {
			jwt: completionJwt,
		},
	})

	console.log('🚚 Creating Worker deployment...')

	// Create a deployment and point all traffic to the version we created
	await client.workers.scripts.deployments.create(config.workerName, {
		account_id: config.accountId,
		strategy: 'percentage',
		versions: [
			{
				percentage: 100,
				version_id: version.id,
			},
		],
	})

	console.log('✅ Deployment successful!')
	return newAssetsState
}

function errorMessage(error: unknown): string {
	if (Error.isError(error)) {
		return error.message
	}
	return String(error)
}

type HashToFileInfoMapValue =
	| { type: 'active'; localPath: string; mime: string }
	| { type: 'obsolete'; path: string }

type HashToFileInfoMap = Map<string, HashToFileInfoMapValue>

const getPath = (x: { path: string }) => x.path

/**
 * Reads all files of all asset sources and creates a manifest
 * mapping their site paths to hash and size.
 */
async function createCfManifest(
	assetPaths: AssetPaths,
	{
		previousAssetsState,
	}: {
		previousAssetsState: AssetsState
	},
): Promise<{
	cfManifest: CfAssetManifest
	hashToFileInfo: HashToFileInfoMap
	newAssetsState: AssetsState
}> {
	const hashToFileInfo = new Map<string, HashToFileInfoMapValue>()

	// 正在使用的文件
	const activeFiles = await pMap(
		assetPaths.entries(),
		async ([destinationUrlPath, localPath]) => {
			const content = await fs.readFile(localPath)
			const extension = path.extname(localPath).slice(1)
			const hash = await getCfFileHash(content.toBase64() as Base64String, extension)
			const mime = getMimeFromExtension(extension)

			hashToFileInfo.set(hash, { type: 'active', localPath, mime })
			return {
				path: destinationUrlPath,
				hash,
				size: content.length,
				localPath,
				mime,
			}
		},
		{ concurrency: 4 },
	)

	// 过时文件
	const obsoleteAssets = getFilesWillBeObsoleteAfterDeploy(
		previousAssetsState,
		Iterator.from(activeFiles).map((x) => x.path),
	)
	obsoleteAssets.forEach(({ hash, path }) => hashToFileInfo.set(hash, { type: 'obsolete', path }))

	const cfManifest: CfAssetManifest = objectify(
		[...obsoleteAssets, ...activeFiles],
		getPath,
		(x): CfManifestFileInfo => pick(x, ['hash', 'size']),
	)
	// 检查
	{
		const activeFileCount = activeFiles.length
		const obsoleteFileCount = obsoleteAssets.length
		const supposedTotalCount = activeFileCount + obsoleteFileCount
		assert.equal(
			Object.keys(cfManifest).length,
			supposedTotalCount,
			'Cloudflare manifest的文件个数不正确',
		)
		console.log(
			`Created manifest with ${supposedTotalCount} files: ${activeFileCount} active, ${obsoleteFileCount} obsolete`,
		)
	}

	const newAssetsState: AssetsState = {
		active: objectify(activeFiles, getPath),
		obsolete: objectify(obsoleteAssets, getPath),
	}

	return { cfManifest, hashToFileInfo, newAssetsState }
}

/**
 * Creates upload payloads from buckets and manifest
 */
async function generateUploadPayload(
	bucket: string[],
	hashToFileInfo: HashToFileInfoMap,
): Promise<CfUploadPayload> {
	async function getPayloadByHash(hash: string): Promise<Uploadable> {
		const info = hashToFileInfo.get(hash)
		assert(info, `未找到此hash对应的文件：${hash}`)

		switch (info.type) {
			case 'active': {
				console.log(`从本地加载：${info.localPath}`)
				const fileContent = await fs.readFile(info.localPath)
				const base64 = fileContent.toBase64()
				return new File([base64], path.basename(info.localPath), { type: info.mime })
			}
			case 'obsolete': {
				console.log(`从远程加载：${info.path}`)
				const { base64, mime } = await fetchObsoleteFile(info.path)
				const calculatedHash = await getCfFileHash(base64, path.extname(info.path).slice(1))
				assert(calculatedHash === hash, `远程 ${info.path} 的hash与记载的不一致`)
				return new File([base64], path.basename(info.path), { type: mime })
			}
		}
	}
	const payload: CfUploadPayload = Object.fromEntries(
		await pMap(bucket, async (hash) => [hash, await getPayloadByHash(hash)], { concurrency: 4 }),
	)
	return payload
}

async function* generateUploadPayloads(
	buckets: string[][],
	hashToFileInfo: HashToFileInfoMap,
): AsyncGenerator<CfUploadPayload> {
	for (const bucket of buckets) {
		yield generateUploadPayload(bucket, hashToFileInfo)
	}
}

async function uploadPayload(
	payload: CfUploadPayload,
	{
		client,
		accountId,
		uploadJwt,
		onCompletionJwtReceived,
	}: {
		client: Cloudflare
		accountId: string
		uploadJwt: string
		onCompletionJwtReceived: (jwt: string) => void
	},
) {
	const response = await client.workers.assets.upload.create(
		{
			account_id: accountId,
			base64: true,
			// @ts-expect-error SB Cloudflare标错类型了
			body: payload,
		},
		{
			headers: { Authorization: `Bearer ${uploadJwt}` },
		},
	)

	if (response.jwt) {
		onCompletionJwtReceived(response.jwt)
	}
}

async function uploadAssets(
	client: Cloudflare,
	payloads: AsyncIterable<CfUploadPayload>,
	{
		totalPayloads,
		uploadJwt,
		accountId,
	}: { totalPayloads: number; uploadJwt: string; accountId: string },
): Promise<string> {
	console.log(`Uploading ${totalPayloads} payload(s)...`)

	let completionJwt: string | undefined
	const setJwt = (value: string) => {
		completionJwt = value
	}

	let i = 1
	for await (const payload of payloads) {
		console.log(`Uploading payload ${i}/${totalPayloads}...`)

		try {
			await uploadPayload(payload, {
				client,
				accountId,
				uploadJwt,
				onCompletionJwtReceived: setJwt,
			})
		} catch (error) {
			throw new Error(`Failed to upload payload ${i + 1}: ${errorMessage(error)}`, { cause: error })
		}

		i++
	}

	if (!completionJwt) {
		throw new Error('Upload completed but no completion JWT received')
	}

	console.log('✅ All assets uploaded successfully')
	return completionJwt
}

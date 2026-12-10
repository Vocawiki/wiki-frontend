import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import { parseArgs } from 'node:util'

import { toSorted } from '@vocawiki/utils/record'
import { getWikiTitleInfo, type NamespaceName } from '@vocawiki/wiki'
import { readJson } from 'fs-extra/esm'
import { convertPathToPattern, globby } from 'globby'
import pMap from 'p-map'
import pProps from 'p-props'
import PQueue from 'p-queue'
import type { MediaWikiApi } from 'wiki-saikou'

import { loadReferencedFiles } from '@/tools/file-usage'

import {
	ASSETS_BASE_URL_IMPLICIT_ORIGIN,
	ASSETS_DIR_IN_OUTPUT_DIR,
	PAGES_DIR,
	NONDEFAULT_CONTENT_MODELS_PATH,
} from '../config'
import type { ContentModel } from '../types'
import { getPageTitleFromFileName } from '../utils/page'
import { comparePath } from '../utils/sorter'
import {
	deletePage,
	deployPage,
	getApi,
	getDeployState,
	lockDeploymentState,
	unlockDeploymentState,
} from './api'
import { deployCloudflareWorker } from './cloudflare'
import { DEPLOYMENT_STATE_PAGE_TITLE } from './config'
import { deploymentSpecifier } from './message'
import {
	deploymentStateSchema,
	type DeploymentContext,
	type DeploymentState,
	type DeploymentTrash,
	type Page,
} from './types'

const namespacePrecedence: NamespaceName[] = ['HTML', 'MediaWiki', 'Template']
const siblingAssetsPathPattern = new RegExp(
	`(?<=['"\`])${RegExp.escape(`../${ASSETS_DIR_IN_OUTPUT_DIR}`)}(?=/)`,
	'gu',
)

const { values: args } = parseArgs({
	args: process.argv,
	options: {
		summary: {
			type: 'string',
			default: '推送构建后的代码',
		},
		'commit-sha': {
			type: 'string',
		},
		help: {
			type: 'boolean',
			short: 'h',
		},
	},
	strict: true,
	allowPositionals: true,
})

if (args.help) {
	console.log('参数:')
	console.log('      --summary <val>     编辑摘要')
	console.log('      --commit-sha <val>  commit SHA')
	console.log('  -h, --help              显示帮助')
} else {
	const commitSha = args['commit-sha'] ?? process.env.GITHUB_SHA
	assert(commitSha, '必须提供 commit SHA')

	await deploy(await getBuiltPages(), { ...args, commitSha, runId: process.env.GITHUB_RUN_ID })
}

async function deploy(pages: Page[], ctx: DeploymentContext) {
	const deployStartedAt = Temporal.Now.instant()
	const api = await getApi()
	const previousDeploymentState = await getDeployState(api)
	if (previousDeploymentState.lockedBy !== undefined) {
		throw new Error(`有进程正在部署，上锁者：${previousDeploymentState.lockedBy}`)
	}

	await lockDeploymentState(api, ctx, previousDeploymentState)

	try {
		const assetsState = await deployCloudflareWorker(ctx, previousDeploymentState)
		const workerDeployFinishedAt = Temporal.Now.instant()
		await deployWikiPages(api, ctx, previousDeploymentState, pages)
		const deployFinishedAt = Temporal.Now.instant()

		const newTrashState = await cleanTrash(
			api,
			ctx,
			previousDeploymentState,
			pages,
			deployFinishedAt,
		)
		const cleanFinishedAt = Temporal.Now.instant()

		const newDeploymentState = deploymentStateSchema.encode({
			version: 4,
			pages: Object.fromEntries(
				pages
					.map((page) => [page.title, { hash: page.hash }] as const)
					.toSorted(([titleA], [titleB]) => comparePath(titleA, titleB)),
			),
			assets: {
				active: toSorted(assetsState.active, ([pathA], [pathB]) => comparePath(pathA, pathB)),
				obsolete: toSorted(
					assetsState.obsolete,
					([pathA, { lastUsed: lastUsedA }], [pathB, { lastUsed: lastUsedB }]) => {
						const timeCompare = Temporal.Instant.compare(lastUsedB, lastUsedA)
						if (timeCompare !== 0) return timeCompare
						return comparePath(pathA, pathB)
					},
				),
			},
			workerDeployFinishedAt,
			referencedFiles: await loadReferencedFiles(),
			trash: newTrashState,
			commitSha: ctx.commitSha,
			runId: ctx.runId,
			deployStartedAt,
			deployFinishedAt,
			cleanFinishedAt,
		})

		await api.postWithEditToken({
			action: 'edit',
			title: DEPLOYMENT_STATE_PAGE_TITLE,
			text: JSON.stringify(newDeploymentState, null, '\t'),
			summary: `部署完成${deploymentSpecifier(ctx)}`,
			tags: 'Bot',
			notminor: true,
			bot: true,
		})
	} catch (error) {
		await unlockDeploymentState(api, ctx, previousDeploymentState)
		throw error
	}
}

async function deployWikiPages(
	api: MediaWikiApi,
	ctx: DeploymentContext,
	previousDeploymentState: DeploymentState,
	pages: Page[],
) {
	const previousPages = previousDeploymentState.pages
	const deployQueue = new PQueue({ concurrency: 2 })

	const canSkipDeploy = ({ title, hash, contentModel }: Page) => {
		const prev = previousPages[title]
		if (!prev) return false
		return hash === prev.hash && contentModel === prev.contentModel
	}

	await deployQueue.addAll(
		pages
			.filter((page) => !canSkipDeploy(page))
			.toSorted((a, b) => {
				const nsA = getWikiTitleInfo(a.title).namespace.name
				const nsB = getWikiTitleInfo(b.title).namespace.name
				const nsAIndex = namespacePrecedence.indexOf(nsA)
				const nsBIndex = namespacePrecedence.indexOf(nsB)
				if (nsAIndex === -1 && nsBIndex === -1) return 0
				if (nsAIndex === -1) return 1
				if (nsBIndex === -1) return -1
				return nsAIndex - nsBIndex
			})
			.map((page) => () => deployPage(api, ctx, page)),
	)
}

async function cleanTrash(
	api: MediaWikiApi,
	ctx: DeploymentContext,
	previousDeploymentState: DeploymentState,
	pages: Page[],
	deployFinishedAt: Temporal.Instant,
): Promise<DeploymentTrash> {
	const { newTrashState, pagesToDelete } = toNewTrashState(previousDeploymentState.trash, {
		previousTitles: Object.keys(previousDeploymentState.pages),
		currentTitles: pages.map(({ title }) => title),
		deployFinishedAt,
	})
	const cleanQueue = new PQueue({ concurrency: 1 })
	await cleanQueue.addAll(pagesToDelete.map((title) => () => deletePage(api, ctx, title)))

	return newTrashState
}

function toNewTrashState(
	previousState: DeploymentTrash,
	{
		previousTitles,
		currentTitles,
		deployFinishedAt,
	}: {
		previousTitles: string[]
		currentTitles: string[]
		deployFinishedAt: Temporal.Instant
	},
): {
	newTrashState: DeploymentTrash
	pagesToDelete: string[]
} {
	const trash = new Map(previousState)
	previousTitles.forEach((title) => trash.set(title, deployFinishedAt))
	currentTitles.forEach((title) => trash.delete(title))
	const earliestInstantToPreserve = Temporal.Now.instant().add({ hours: -7 * 24 }) // 清理超过7天的垃圾
	const pagesToDelete = []
	for (const [title, dateAdded] of trash.entries()) {
		if (Temporal.Instant.compare(dateAdded, earliestInstantToPreserve) > 0) {
			break
		}
		pagesToDelete.push(title)
		trash.delete(title)
	}

	return {
		newTrashState: trash,
		pagesToDelete,
	}
}

async function getPageContentSha1(content: string): Promise<string> {
	const bytes = new TextEncoder().encode(content)
	const hashBuffer = await crypto.subtle.digest('SHA-1', bytes)
	const hashHex = new Uint8Array(hashBuffer).toHex()
	return hashHex
}

async function getBuiltPages(): Promise<Page[]> {
	const directory = convertPathToPattern(PAGES_DIR)
	const { entries, nondefaultContentModels } = await pProps({
		entries: globby([`${directory}/*`, `!${directory}/*.map`], { stats: true }),
		nondefaultContentModels: readJson(NONDEFAULT_CONTENT_MODELS_PATH, 'utf-8') as Promise<
			Record<string, ContentModel>
		>,
	})
	return pMap(entries, async (entry): Promise<Page> => {
		const title = getPageTitleFromFileName(entry.name)
		const contentWithSourceMapComment = await fs.readFile(entry.path, 'utf-8')
		const content = contentWithSourceMapComment
			.replace(/\n\/\/# sourceMappingURL=.+/u, '')
			// 在 ResourceLoader 模块（构建到 dist/pages，从 /load.php?... 请求）中，
			// 导入位于 Worker（构建到 dist/assets，从 /assets/... 请求）中的模块时，会出现：
			//   import("../assets/xxx.js")
			// 需要将其改写成：
			//   import("/assets/xxx.js")
			.replaceAll(siblingAssetsPathPattern, ASSETS_BASE_URL_IMPLICIT_ORIGIN)
		return {
			title,
			content,
			hash: await getPageContentSha1(content),
			contentModel: nondefaultContentModels[title],
		}
	})
}

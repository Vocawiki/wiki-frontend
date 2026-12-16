import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

import { outputFile } from 'fs-extra/esm'
import PQueue from 'p-queue'
import type { MediaWikiApi } from 'wiki-saikou'

import { comparePath } from '@vocawiki/utils/path'
import { toSorted } from '@vocawiki/utils/record'
import { getWikiTitleInfo, type NamespaceName } from '@vocawiki/wiki'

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
import { assertReleaseTag } from './release-tag'
import {
	deploymentStateSchema,
	type DeploymentContext,
	type DeploymentState,
	type DeploymentTrash,
	type Page,
} from './types'

const namespacePrecedence: NamespaceName[] = ['HTML', 'MediaWiki', 'Template']

/** dry run时拟写入的部署状态保存位置 */
const DRY_RUN_STATE_PATH = fileURLToPath(new URL('../dist/Deployment.json', import.meta.url))

const { values: args } = parseArgs({
	args: process.argv,
	options: {
		summary: {
			type: 'string',
		},
		'commit-sha': {
			type: 'string',
		},
		tag: {
			type: 'string',
		},
		'dry-run': {
			type: 'boolean',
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
	console.log('      --commit-sha <val>  commit SHA，默认取GITHUB_SHA')
	console.log('      --tag <val>         发布标签（如v2026.1213.1400），只用于生成编辑摘要')
	console.log(
		'      --dry-run           只计算部署结果，不实际部署；状态保存到dist/Deployment.json',
	)
	console.log('  -h, --help              显示帮助')
} else {
	const commitSha = args['commit-sha'] ?? process.env.GITHUB_SHA
	assert(commitSha, '必须提供commit SHA')
	if (args.tag !== undefined) {
		// 标签同时被渲染服务的发布使用，格式错了就别开始部署了
		assertReleaseTag(args.tag)
	}

	// 读构建产物的模块会import两份JSON，按需加载：`--help`不该要求先构建
	const { getBuiltPages, getReferencedFiles } = await import('./pages')
	await deploy(
		{ pages: await getBuiltPages(), referencedFiles: getReferencedFiles() },
		{
			summary: args.summary ?? (args.tag ? `部署${args.tag}` : '推送构建后的代码'),
			commitSha,
			releaseTag: args.tag,
			runId: process.env.GITHUB_RUN_ID,
		},
		{ dryRun: args['dry-run'] ?? false },
	)
}

async function deploy(
	{ pages, referencedFiles }: { pages: Page[]; referencedFiles: Set<string> },
	ctx: DeploymentContext,
	{ dryRun }: { dryRun: boolean },
) {
	const deployStartedAt = Temporal.Now.instant()
	const api = await getApi({ login: !dryRun })
	const previousDeploymentState = await getDeployState(api)
	if (previousDeploymentState.lockedBy !== undefined) {
		throw new Error(`有进程正在部署，上锁者：${previousDeploymentState.lockedBy}`)
	}

	if (!dryRun) {
		await lockDeploymentState(api, ctx, previousDeploymentState)
	}

	try {
		const assetsState = await deployCloudflareWorker(previousDeploymentState.assets, {
			dryRun,
		})
		const workerDeployFinishedAt = Temporal.Now.instant()
		await deployWikiPages(api, ctx, previousDeploymentState, pages, { dryRun })
		const deployFinishedAt = Temporal.Now.instant()

		const newTrashState = await cleanTrash(
			api,
			ctx,
			previousDeploymentState,
			pages,
			deployFinishedAt,
			{ dryRun },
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
			referencedFiles,
			trash: newTrashState,
			commitSha: ctx.commitSha,
			runId: ctx.runId,
			deployStartedAt,
			deployFinishedAt,
			cleanFinishedAt,
		})

		const stateJson = JSON.stringify(newDeploymentState, null, '\t')

		if (dryRun) {
			await outputFile(DRY_RUN_STATE_PATH, `${stateJson}\n`, 'utf-8')
			console.log(`🧪 Dry run：未修改线上内容，部署状态已保存到 ${DRY_RUN_STATE_PATH}`)
			return
		}

		await api.postWithEditToken({
			action: 'edit',
			title: DEPLOYMENT_STATE_PAGE_TITLE,
			text: stateJson,
			summary: `部署完成${deploymentSpecifier(ctx)}`,
			tags: 'Bot',
			notminor: true,
			bot: true,
		})
	} catch (error) {
		if (!dryRun) {
			await unlockDeploymentState(api, ctx, previousDeploymentState)
		}
		throw error
	}
}

async function deployWikiPages(
	api: MediaWikiApi,
	ctx: DeploymentContext,
	previousDeploymentState: DeploymentState,
	pages: Page[],
	{ dryRun }: { dryRun: boolean },
) {
	const previousPages = previousDeploymentState.pages
	const deployQueue = new PQueue({ concurrency: 2 })

	const canSkipDeploy = ({ title, hash, contentModel }: Page) => {
		const prev = previousPages[title]
		if (!prev) return false
		return hash === prev.hash && contentModel === prev.contentModel
	}

	const pagesToDeploy = pages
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

	if (dryRun) {
		console.log(
			`🧪 Dry run：将更新 ${pagesToDeploy.length} 个页面，${pages.length - pagesToDeploy.length} 个页面未变化`,
		)
		return
	}

	await deployQueue.addAll(pagesToDeploy.map((page) => () => deployPage(api, ctx, page)))
}

async function cleanTrash(
	api: MediaWikiApi,
	ctx: DeploymentContext,
	previousDeploymentState: DeploymentState,
	pages: Page[],
	deployFinishedAt: Temporal.Instant,
	{ dryRun }: { dryRun: boolean },
): Promise<DeploymentTrash> {
	const { newTrashState, pagesToDelete } = toNewTrashState(previousDeploymentState.trash, {
		previousTitles: Object.keys(previousDeploymentState.pages),
		currentTitles: pages.map(({ title }) => title),
		deployFinishedAt,
	})

	if (dryRun) {
		console.log(`🧪 Dry run：将删除 ${pagesToDelete.length} 个超过7天的无用页面`)
		return newTrashState
	}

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

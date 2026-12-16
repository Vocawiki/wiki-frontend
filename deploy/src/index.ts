import assert from 'node:assert/strict'
import { parseArgs } from 'node:util'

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
	)
}

async function deploy(
	{ pages, referencedFiles }: { pages: Page[]; referencedFiles: Set<string> },
	ctx: DeploymentContext,
) {
	const deployStartedAt = Temporal.Now.instant()
	const api = await getApi()
	const previousDeploymentState = await getDeployState(api)
	if (previousDeploymentState.lockedBy !== undefined) {
		throw new Error(`有进程正在部署，上锁者：${previousDeploymentState.lockedBy}`)
	}

	await lockDeploymentState(api, ctx, previousDeploymentState)

	try {
		const assetsState = await deployCloudflareWorker(previousDeploymentState.assets)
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
			referencedFiles,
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

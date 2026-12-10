import { escapeHtml as escapeHtmlString } from '@vocawiki/utils/html'

import type { IslandCatalog, IslandRenderer, IslandReport } from '../islands/types'
import type { Logger } from '../logging'
import type { ComponentRequest } from '../protocol/schemas'
import type { ComponentAssociations, ComponentContent, ComponentResult } from '../protocol/types'
import type { EtagStore } from '../store/etag-store'
import type { TrustedHtmlString } from '../types'
import { computeEtag, computeIslandId, hashProps } from './etag'

/** 提示与错误信息都很容易变长，截断以免塞爆页面 */
const MAX_MESSAGE_LENGTH = 500

class RenderTimeoutError extends Error {
	override readonly name = 'RenderTimeoutError'
}

function truncate(message: string): string {
	const singleLine = message.replaceAll(/\s+/gu, ' ').trim()

	return singleLine.length > MAX_MESSAGE_LENGTH
		? `${singleLine.slice(0, MAX_MESSAGE_LENGTH)}…`
		: singleLine
}

function timeCostSince(startedAt: number): number {
	return Math.max(0, Math.round(performance.now() - startedAt))
}

/** 只有真正声明了内容的关联才放进响应，省得给每个组件都附四个空数组 */
type MutableAssociations = {
	-readonly [Key in keyof ComponentAssociations]?: readonly string[]
}

function pickAssociations(report: IslandReport): ComponentAssociations | undefined {
	const associations: MutableAssociations = {}
	let hasAny = false

	for (const key of ['linkedPages', 'externalLinks', 'categories', 'usedFiles'] as const) {
		const values = report.associations[key]
		if (values.length === 0) continue
		associations[key] = values
		hasAny = true
	}

	return hasAny ? associations : undefined
}

/** 失败时也要有content：读者看到的是这一段 */
function failureContent(componentName: string): TrustedHtmlString {
	return `<strong class="error">组件“${escapeHtmlString(componentName)}”暂时不可用</strong>` as TrustedHtmlString
}

function buildFailure(
	request: ComponentRequest,
	etagName: string,
	message: string,
	startedAt: number,
): ComponentResult {
	const content: ComponentContent = { inPlace: failureContent(request.use) }

	return {
		id: request.id,
		etag: computeEtag(etagName, content),
		success: false,
		content,
		warning: truncate(message),
		metrics: { timeCostMs: timeCostSince(startedAt) },
	}
}

/** 让渲染在批次截止时间前一定结束，避免拖垮整页 */
function withDeadline<T>(task: Promise<T>, signal: AbortSignal): Promise<T> {
	if (signal.aborted) {
		return Promise.reject(
			signal.reason instanceof Error ? signal.reason : new RenderTimeoutError('渲染超时'),
		)
	}

	return new Promise<T>((resolve, reject) => {
		const onAbort = () => {
			reject(signal.reason instanceof Error ? signal.reason : new RenderTimeoutError('渲染超时'))
		}

		signal.addEventListener('abort', onAbort, { once: true })

		task.then(
			(value) => {
				signal.removeEventListener('abort', onAbort)
				resolve(value)
			},
			(error: unknown) => {
				signal.removeEventListener('abort', onAbort)
				reject(error instanceof Error ? error : new Error(String(error)))
			},
		)
	})
}

export interface RenderComponentOptions {
	readonly request: ComponentRequest
	readonly contentLanguage: string
	readonly catalog: IslandCatalog
	readonly renderIsland: IslandRenderer
	readonly etagStore: EtagStore
	/** 批次共享的截止信号 */
	readonly signal: AbortSignal
	readonly log: Logger
}

async function storeEtag(
	options: RenderComponentOptions,
	componentName: string,
	props: Record<string, unknown>,
	etag: string,
): Promise<void> {
	const propsHash = hashProps(options.contentLanguage, props)

	try {
		await options.etagStore.setEtag(componentName, propsHash, etag)
	} catch (error) {
		// 记不住etag不影响本次渲染，但之后就没法精确失效这一份结果了
		options.log.error(`组件“${componentName}”的etag写入Redis失败`, error)
	}
}

/**
 * 渲染一个组件，任何异常都转换成 `success: false` 的结果——
 * 协议要求每个请求里的 `id` 都有对应元素，宁可在页面上显示一句错误。
 */
export async function renderComponent(options: RenderComponentOptions): Promise<ComponentResult> {
	const startedAt = performance.now()
	const { request, catalog, log } = options

	const entry = catalog.get(request.use)
	if (!entry) {
		log.warn(`未知组件：${request.use}`)

		return buildFailure(request, 'unknown', `未知组件“${request.use}”`, startedAt)
	}

	// props来自wiki编辑者，先过schema：不合规的字段丢弃、类型不对就整份拒绝
	const parsed = entry.props.safeParse(request.props)
	if (!parsed.success) {
		const issues = parsed.error.issues
			.map((issue) => `${issue.path.join('.') || '(根)'}: ${issue.message}`)
			.join('；')
		log.warn(`组件“${entry.name}”的props不合法`, issues)

		return buildFailure(request, entry.name, `props不合法：${issues}`, startedAt)
	}

	const componentLog = log.withTag(entry.name)
	const islandId = computeIslandId(entry.name, options.contentLanguage, parsed.data)

	let island
	try {
		island = await withDeadline(
			options.renderIsland({
				component: entry.name,
				props: parsed.data,
				contentLanguage: options.contentLanguage,
				id: islandId,
			}),
			options.signal,
		)
	} catch (error) {
		// 截止信号触发时，React往往抛出的是DOMException，换成对编辑者更有意义的说法
		if (options.signal.aborted) {
			componentLog.error('渲染超时，已放弃')

			return buildFailure(request, entry.name, '渲染超时', startedAt)
		}

		const message = error instanceof Error ? error.message : String(error)
		componentLog.error('渲染失败', error)

		return buildFailure(request, entry.name, `渲染失败：${message}`, startedAt)
	}

	const content: ComponentContent = {
		inPlace: island.html,
		head: island.head,
		body: island.bodyEnd,
	}
	const etag = computeEtag(entry.name, content)
	await storeEtag(options, entry.name, parsed.data, etag)

	componentLog.debug(`渲染完成，etag=${etag}，岛id=${islandId}，耗时${timeCostSince(startedAt)}ms`)

	const associations = pickAssociations(island.report)

	return {
		id: request.id,
		etag,
		success: true,
		content,
		...(island.report.warning ? { warning: island.report.warning } : {}),
		...(associations ? { associations } : {}),
		metrics: { timeCostMs: timeCostSince(startedAt) },
	}
}

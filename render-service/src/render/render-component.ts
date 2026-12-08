import type { RegisteredComponent, RenderOutput } from '../component/define'
import { escapeHtml } from '../component/html'
import type { ComponentRegistry } from '../component/registry'
import type { Logger } from '../logging'
import type { ComponentRequest } from '../protocol/schemas'
import type { ComponentContent, ComponentResult } from '../protocol/types'
import type { EtagStore } from '../store/etag-store'
import type { TrustedHtmlString } from '../types'
import { computeEtag, hashProps } from './etag'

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

function pickContent(output: RenderOutput): ComponentContent {
	const content: ComponentContent = {}

	if (output.inPlace !== undefined) content.inPlace = output.inPlace
	if (output.head !== undefined) content.head = output.head
	if (output.body !== undefined) content.body = output.body

	return content
}

/**
 * 组件可能返回不合规的东西（尤其是JS写的组件），类型检查在运行时是无效的，
 * 这里兜底，否则一个 `undefined` 会让整批结果结构不合规、整个页面失败。
 */
function assertOutput(output: unknown): asserts output is RenderOutput {
	if (typeof output !== 'object' || output === null) {
		throw new TypeError('组件没有返回对象')
	}

	for (const key of ['inPlace', 'head', 'body', 'warning'] as const) {
		const value = (output as Record<string, unknown>)[key]
		if (value !== undefined && typeof value !== 'string') {
			throw new TypeError(`组件的 ${key} 不是字符串`)
		}
	}
}

/** 失败时也要有content：读者看到的是这一段 */
function failureContent(componentName: string): TrustedHtmlString {
	return `<strong class="error">组件“${escapeHtml(componentName)}”暂时不可用</strong>` as TrustedHtmlString
}

function buildFailure(
	request: ComponentRequest,
	etagName: string,
	message: string,
	startedAt: number,
): ComponentResult {
	const inPlace = failureContent(request.use)

	return {
		id: request.id,
		etag: computeEtag(etagName, { inPlace }),
		success: false,
		content: { inPlace },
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
	readonly registry: ComponentRegistry
	readonly etagStore: EtagStore
	/** 批次共享的截止信号 */
	readonly signal: AbortSignal
	readonly log: Logger
}

async function storeEtag(
	options: RenderComponentOptions,
	definition: RegisteredComponent,
	props: Record<string, unknown>,
	etag: string,
): Promise<void> {
	const propsHash = hashProps(options.contentLanguage, props)

	try {
		await options.etagStore.setEtag(definition.name, propsHash, etag)
	} catch (error) {
		// 记不住etag不影响本次渲染，但之后就没法精确失效这一份结果了
		options.log.error(`组件“${definition.name}”的etag写入Redis失败`, error)
	}
}

/**
 * 渲染一个组件，任何异常都转换成 `success: false` 的结果——
 * 协议要求每个请求里的 `id` 都有对应元素，宁可在页面上显示一句错误。
 */
export async function renderComponent(options: RenderComponentOptions): Promise<ComponentResult> {
	const startedAt = performance.now()
	const { request, registry, log } = options

	const definition = registry.get(request.use)
	if (!definition) {
		log.warn(`未知组件：${request.use}`)

		return buildFailure(request, 'unknown', `未知组件“${request.use}”`, startedAt)
	}

	const parsed = definition.props.safeParse(request.props)
	if (!parsed.success) {
		const issues = parsed.error.issues
			.map((issue) => `${issue.path.join('.') || '(根)'}: ${issue.message}`)
			.join('；')
		log.warn(`组件“${definition.name}”的props不合法`, issues)

		return buildFailure(request, definition.name, `props不合法：${issues}`, startedAt)
	}

	const componentLog = log.withTag(definition.name)

	let output: RenderOutput
	try {
		const rendered = await withDeadline(
			Promise.resolve(
				definition.render({
					props: parsed.data,
					contentLanguage: options.contentLanguage,
					signal: options.signal,
					log: componentLog,
				}),
			),
			options.signal,
		)
		assertOutput(rendered)
		output = rendered
	} catch (error) {
		// 截止信号触发时组件往往抛出的是DOMException，换成对编辑者更有意义的说法
		if (options.signal.aborted) {
			componentLog.error('渲染超时，已放弃')

			return buildFailure(request, definition.name, '渲染超时', startedAt)
		}

		const message = error instanceof Error ? error.message : String(error)
		componentLog.error('渲染失败', error)

		return buildFailure(request, definition.name, `渲染失败：${message}`, startedAt)
	}

	const etag = computeEtag(definition.name, output)
	await storeEtag(options, definition, parsed.data, etag)

	componentLog.debug(`渲染完成，etag=${etag}，耗时${timeCostSince(startedAt)}ms`)

	return {
		id: request.id,
		etag,
		success: true,
		content: pickContent(output),
		...(output.warning ? { warning: output.warning } : {}),
		...(output.associations ? { associations: output.associations } : {}),
		metrics: { timeCostMs: timeCostSince(startedAt) },
	}
}

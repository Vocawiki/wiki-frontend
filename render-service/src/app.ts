import { cors } from '@elysia/cors'
import { node } from '@elysia/node'
import { Elysia, NotFound, ParseError, ValidationError } from 'elysia'

import type { ComponentRegistry } from './component/registry'
import type { Config } from './config'
import type { Logger } from './logging'
import {
	HEALTH_PATH,
	PROTOCOL_HEADER,
	PROTOCOL_MAJOR,
	PROTOCOL_VERSION,
	RENDER_PATH,
	isSupportedProtocolVersion,
} from './protocol/constants'
import { renderRequestSchema } from './protocol/schemas'
import type { ErrorResponse } from './protocol/types'
import { renderBatch } from './render/render-batch'
import type { EtagStore } from './store/etag-store'

export interface AppDependencies {
	readonly config: Config
	readonly registry: ComponentRegistry
	readonly etagStore: EtagStore
	readonly log: Logger
}

function createRequestId(): string {
	return crypto.randomUUID()
}

/**
 * 创建HTTP应用。
 *
 * 只有两个对外端点：
 * - `POST /api/v0/render`：MediaWiki解析页面时一次提交一页上所有组件；
 * - `GET /healthz`：存活探针。
 *
 * 失效通知是反过来由服务调用MediaWiki，不在这里。
 */
export function createApp(dependencies: AppDependencies) {
	const { config, registry, etagStore, log } = dependencies

	return new Elysia({ adapter: node(), name: 'render-service' })
		.use(
			cors({
				// 渲染结果是公开内容，开发预览又跨端口，放开来源即可
				origin: true,
				credentials: false,
			}),
		)
		.get(HEALTH_PATH, () => ({ status: 'ok' as const }))
		.post(RENDER_PATH, { body: renderRequestSchema }, async ({ body, request, set, status }) => {
			const requestId = createRequestId()
			const startedAt = performance.now()

			const protocolVersion = request.headers.get(PROTOCOL_HEADER)
			if (!isSupportedProtocolVersion(protocolVersion)) {
				log.warn(
					`[${requestId}] 拒绝请求：协议版本“${protocolVersion ?? '(缺失)'}”与主版本${PROTOCOL_MAJOR}不兼容`,
				)

				return status(400, {
					error: 'unsupported protocol version',
					details: [`需要主版本${PROTOCOL_MAJOR}，收到${protocolVersion ?? '(缺失)'}`],
				} satisfies ErrorResponse)
			}

			set.headers[PROTOCOL_HEADER] = PROTOCOL_VERSION

			log.info(
				`[${requestId}] 收到渲染请求：${body.components.length}个组件，语言${body.contentLanguage}，来自${request.headers.get('user-agent') ?? '未知客户端'}`,
			)

			try {
				const results = await renderBatch({
					request: body,
					registry,
					etagStore,
					budgetMs: config.renderBudgetMs,
					log,
					requestId,
				})

				set.headers['server-timing'] = `render;dur=${Math.round(performance.now() - startedAt)}`

				return results
			} catch (error) {
				// 走到这里说明是服务自身的bug（组件层的错误已各自转成success:false）
				log.error(`[${requestId}] 渲染整批失败`, error)

				return status(500, {
					error: 'render batch failed',
					details: [error instanceof Error ? error.message : String(error)],
				} satisfies ErrorResponse)
			}
		})
		.onError(({ error, request, status }) => {
			const requestId = createRequestId()
			const url = new URL(request.url)

			if (error instanceof NotFound) {
				log.warn(`[${requestId}] 404 ${request.method} ${url.pathname}`)

				return status(404, { error: 'not found' } satisfies ErrorResponse)
			}

			if (error instanceof ValidationError || error instanceof ParseError) {
				log.warn(`[${requestId}] 请求不合法：${error.name}: ${error.message}`)

				return status(400, {
					error: 'invalid request',
					details: [error.message],
				} satisfies ErrorResponse)
			}

			log.error(`[${requestId}] 未处理的错误：${request.method} ${url.pathname}`, error)

			return status(500, { error: 'internal error' } satisfies ErrorResponse)
		})
}

/** 供 Eden Treaty 使用的服务类型 */
export type RenderServiceApp = ReturnType<typeof createApp>

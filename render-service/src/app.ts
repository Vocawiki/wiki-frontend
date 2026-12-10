import { cors } from '@elysia/cors'
import { node } from '@elysia/node'
import { Elysia, NotFound, ParseError, ValidationError } from 'elysia'

import type { Config } from './config'
import type { IslandCatalog, IslandRenderer } from './islands/types'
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

/** 组件清单，方便生成端（以及人）确认组件名有没有写错 */
const COMPONENTS_PATH = '/api/v0/components'

export interface AppDependencies {
	readonly config: Config
	readonly catalog: IslandCatalog
	readonly renderIsland: IslandRenderer
	readonly etagStore: EtagStore
	readonly log: Logger
	/** 没被任何路由命中的请求交给它（生产环境里是静态资源 + 404） */
	readonly fallback?: (request: Request) => Promise<Response>
}

function createRequestId(): string {
	return crypto.randomUUID()
}

function notFound(): Promise<Response> {
	return Promise.resolve(new Response('not found', { status: 404 }))
}

/**
 * 创建HTTP应用。
 *
 * 对外端点：
 * - `POST /api/v0/render`：MediaWiki解析页面时一次提交一页上所有组件
 * - `GET /api/v0/components`：组件清单（名字 + 说明），排错用
 * - `GET /healthz`：存活探针
 *
 * 失效通知是反过来由服务调用MediaWiki，不在这里。
 */
export function createApp(dependencies: AppDependencies) {
	const { config, catalog, renderIsland, etagStore, log } = dependencies

	return (
		new Elysia({ adapter: node(), name: 'render-service' })
			.use(
				cors({
					// 渲染结果是公开内容，开发预览又跨端口，放开来源即可
					origin: true,
					credentials: false,
				}),
			)
			.get(HEALTH_PATH, () => ({ status: 'ok' as const }))
			.get(COMPONENTS_PATH, () => ({
				components: catalog.list().map(({ name, description }) => ({ name, description })),
			}))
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
						catalog,
						renderIsland,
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
			// 用 `mount` 而不是 `all('/*')`：它注册的是 `parse: 'none'`，不会消费请求体，
			// 也能原样透传 `Response`（静态资源、流式响应）
			.mount(dependencies.fallback ?? notFound)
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
	)
}

/** 供 Eden Treaty 使用的服务类型 */
export type RenderServiceApp = ReturnType<typeof createApp>

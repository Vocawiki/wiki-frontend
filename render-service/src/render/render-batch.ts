import type { IslandCatalog, IslandRenderer } from '../islands/types'
import type { Logger } from '../logging'
import type { RenderRequest } from '../protocol/schemas'
import type { ComponentResult } from '../protocol/types'
import type { EtagStore } from '../store/etag-store'
import { renderComponent } from './render-component'

export interface RenderBatchOptions {
	readonly request: RenderRequest
	readonly catalog: IslandCatalog
	readonly renderIsland: IslandRenderer
	readonly etagStore: EtagStore
	/**
	 * 整批共享的时间预算。
	 * MediaWiki给整批请求1秒，组件再慢也只能用到这里为止。
	 */
	readonly budgetMs: number
	readonly log: Logger
	readonly requestId: string
}

/**
 * 渲染一批组件。
 *
 * 组件之间并行执行，共享同一个截止信号；每个组件失败只影响它自己。
 */
export async function renderBatch(options: RenderBatchOptions): Promise<ComponentResult[]> {
	const startedAt = performance.now()
	const { request, log, requestId } = options

	const signal = AbortSignal.timeout(options.budgetMs)

	const results = await Promise.all(
		request.components.map((componentRequest) =>
			renderComponent({
				request: componentRequest,
				contentLanguage: request.contentLanguage,
				catalog: options.catalog,
				renderIsland: options.renderIsland,
				etagStore: options.etagStore,
				signal,
				log,
			}),
		),
	)

	const elapsed = Math.round(performance.now() - startedAt)
	const failed = results.filter((result) => !result.success).length
	const serviceTime = results.reduce((sum, result) => sum + (result.metrics?.timeCostMs ?? 0), 0)

	log.info(
		`[${requestId}] 渲染完成：${results.length}个组件，失败${failed}个，墙钟${elapsed}ms，组件耗时合计${serviceTime}ms（语言${request.contentLanguage}）`,
	)

	for (const result of results) {
		log.debug(
			`[${requestId}] ${result.id} → ${result.success ? 'ok' : 'failed'}，${result.metrics?.timeCostMs ?? 0}ms，etag=${result.etag}`,
		)
	}

	return results
}

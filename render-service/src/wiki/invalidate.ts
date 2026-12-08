import type { Logger } from '../logging'
import { invalidateResponseSchema, type InvalidateResponse } from '../protocol/schemas'

export type InvalidateMode = 'refresh' | 'stale'

/** 指认哪些etag作废。三者范围取并集，至少给一个。 */
export interface InvalidateScope {
	/** 精确列出，单次最多1000个，超出会被服务端截断，这里会自己分批 */
	readonly etags?: readonly string[]
	/** 所有以此开头的etag，最长255字节 */
	readonly prefix?: string
	/** 索引里的所有etag，代价最大 */
	readonly all?: boolean
}

export interface InvalidateResult {
	/** 精确列出的etag中被接受的数量，用prefix/all时为0 */
	readonly etags: number
	readonly prefix: string | null
	readonly all: boolean
	/** 索引里有记录的、命中范围的页面数 */
	readonly pages: number
	/** 因此排队的作业数 */
	readonly queued: number
	readonly mode: InvalidateMode
}

export interface Invalidator {
	readonly enabled: boolean
	readonly invalidate: (scope: InvalidateScope, mode: InvalidateMode) => Promise<InvalidateResult>
}

export class InvalidateError extends Error {
	override readonly name = 'InvalidateError'

	readonly status: number
	readonly body: string

	constructor(message: string, status: number, body = '') {
		super(message)
		this.status = status
		this.body = body
	}
}

/** MediaWiki一次最多接受1000个etag */
const MAX_ETAGS_PER_REQUEST = 1000

export interface InvalidatorOptions {
	readonly url: string
	readonly secret: string
	readonly timeoutMs: number
	readonly log: Logger
	/** 便于测试替换 */
	readonly fetchImpl?: typeof fetch
}

function hasScope(scope: InvalidateScope): boolean {
	return (
		(scope.etags !== undefined && scope.etags.length > 0) ||
		(scope.prefix !== undefined && scope.prefix !== '') ||
		scope.all === true
	)
}

function mergeResults(
	results: readonly InvalidateResult[],
	mode: InvalidateMode,
	scope: InvalidateScope,
): InvalidateResult {
	return {
		etags: results.reduce((sum, result) => sum + result.etags, 0),
		prefix: scope.prefix ?? null,
		all: scope.all === true,
		pages: results.reduce((sum, result) => sum + result.pages, 0),
		queued: results.reduce((sum, result) => sum + result.queued, 0),
		mode,
	}
}

export function createInvalidator(options: InvalidatorOptions): Invalidator {
	const { url, secret, timeoutMs, log, fetchImpl = fetch } = options

	async function postOnce(scope: InvalidateScope, mode: InvalidateMode): Promise<InvalidateResult> {
		const startedAt = performance.now()
		const body = {
			...(scope.etags ? { etags: [...scope.etags] } : {}),
			...(scope.prefix ? { prefix: scope.prefix } : {}),
			...(scope.all ? { all: true } : {}),
			mode,
		}

		log.debug(`调用失效端点：${url}`, { body })

		let response: Response
		try {
			response = await fetchImpl(url, {
				method: 'POST',
				headers: {
					authorization: `Bearer ${secret}`,
					'content-type': 'application/json',
					accept: 'application/json',
				},
				body: JSON.stringify(body),
				signal: AbortSignal.timeout(timeoutMs),
			})
		} catch (error) {
			log.error(`失效请求失败：${url}`, error)
			throw new InvalidateError(
				`无法连接失效端点：${error instanceof Error ? error.message : String(error)}`,
				0,
			)
		}

		const text = await response.text()
		const elapsed = Math.round(performance.now() - startedAt)

		if (!response.ok) {
			log.error(
				`失效请求被拒绝：${response.status}（${elapsed}ms）`,
				text.length > 0 ? text.slice(0, 500) : undefined,
			)
			throw new InvalidateError(`失效端点返回${response.status}`, response.status, text)
		}

		let payload: InvalidateResponse = {}
		try {
			payload = invalidateResponseSchema.parse(JSON.parse(text) as unknown)
		} catch (error) {
			// 响应体不可解析不影响"已排队"这个事实，但值得记下来
			log.warn('无法解析失效端点的响应体', error)
		}

		const result: InvalidateResult = {
			etags: payload.etags ?? 0,
			prefix: payload.prefix ?? null,
			all: payload.all ?? false,
			pages: payload.pages ?? 0,
			queued: payload.queued ?? 0,
			mode,
		}

		log.info(
			`失效已排队：etags=${result.etags} prefix=${result.prefix ?? '-'} all=${result.all} pages=${result.pages} queued=${result.queued} mode=${mode}（${elapsed}ms）`,
		)

		return result
	}

	return {
		enabled: true,

		invalidate: async (scope, mode) => {
			if (!hasScope(scope)) {
				throw new TypeError('失效范围为空：etags、prefix、all 至少要给一个有意义的')
			}

			const etags = scope.etags ?? []
			if (etags.length <= MAX_ETAGS_PER_REQUEST) {
				return postOnce(scope, mode)
			}

			const chunks: string[][] = []
			for (let offset = 0; offset < etags.length; offset += MAX_ETAGS_PER_REQUEST) {
				chunks.push(etags.slice(offset, offset + MAX_ETAGS_PER_REQUEST))
			}

			log.debug(`etag数量${etags.length}超过单次上限，分${chunks.length}批发送`)

			const results = await Promise.all(
				chunks.map((chunk) => postOnce({ ...scope, etags: chunk }, mode)),
			)

			return mergeResults(results, mode, scope)
		},
	}
}

/** 未配置失效端点时的占位实现，只记日志，不抛错 */
export function createDisabledInvalidator(log: Logger): Invalidator {
	return {
		enabled: false,
		invalidate: (scope, mode) => {
			log.warn('未配置失效端点，跳过失效通知', { scope, mode })

			return Promise.resolve({
				etags: scope.etags?.length ?? 0,
				prefix: scope.prefix ?? null,
				all: scope.all === true,
				pages: 0,
				queued: 0,
				mode,
			})
		},
	}
}

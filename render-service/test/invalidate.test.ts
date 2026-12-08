import { describe, expect, it } from 'vitest'

import {
	InvalidateError,
	createDisabledInvalidator,
	createInvalidator,
} from '../src/wiki/invalidate'
import { silentLog } from './helpers'

interface CapturedRequest {
	readonly url: string
	readonly init: RequestInit
	readonly body: unknown
}

interface FakeFetch {
	readonly fetchImpl: typeof fetch
	readonly captured: CapturedRequest[]
}

function requestURL(input: string | URL | Request): string {
	if (typeof input === 'string') return input

	return input instanceof URL ? input.href : input.url
}

function createFetch(
	handler?: (request: CapturedRequest) => Response | Promise<Response>,
): FakeFetch {
	const captured: CapturedRequest[] = []

	const fetchImpl = (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
		const request: CapturedRequest = {
			url: requestURL(input),
			init: init ?? {},
			body: typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined,
		}
		captured.push(request)

		return Promise.resolve(
			handler?.(request) ??
				Response.json({ etags: 1, prefix: null, all: false, pages: 2, queued: 2, mode: 'refresh' }),
		)
	}

	return { fetchImpl, captured }
}

const baseOptions = {
	url: 'https://wiki.example/rest.php/rawhtml-component/v0/invalidate',
	secret: 's3cret',
	timeoutMs: 1000,
	log: silentLog,
}

describe('createInvalidator', () => {
	it('按协议POST，带Bearer密钥与mode', async () => {
		const { fetchImpl, captured } = createFetch()
		const invalidator = createInvalidator({ ...baseOptions, fetchImpl })

		const result = await invalidator.invalidate({ etags: ['a', 'b'] }, 'stale')

		expect(captured).toHaveLength(1)
		expect(captured[0]?.url).toBe(baseOptions.url)
		expect(captured[0]?.init.method).toBe('POST')

		const headers = captured[0]?.init.headers as Record<string, string>
		expect(headers.authorization).toBe('Bearer s3cret')
		expect(headers['content-type']).toBe('application/json')

		expect(captured[0]?.body).toEqual({ etags: ['a', 'b'], mode: 'stale' })
		expect(result).toEqual({
			etags: 1,
			prefix: null,
			all: false,
			pages: 2,
			queued: 2,
			mode: 'stale',
		})
	})

	it('prefix与all原样传给端点', async () => {
		const { fetchImpl, captured } = createFetch()
		const invalidator = createInvalidator({ ...baseOptions, fetchImpl })

		await invalidator.invalidate({ prefix: 'ExampleCard:' }, 'refresh')
		await invalidator.invalidate({ all: true }, 'stale')

		expect(captured[0]?.body).toEqual({ prefix: 'ExampleCard:', mode: 'refresh' })
		expect(captured[1]?.body).toEqual({ all: true, mode: 'stale' })
	})

	it('超过1000个etag时自动分批', async () => {
		const { fetchImpl, captured } = createFetch()
		const invalidator = createInvalidator({ ...baseOptions, fetchImpl })

		const etags = Array.from({ length: 2500 }, (_value, index) => `etag-${index}`)
		const result = await invalidator.invalidate({ etags }, 'refresh')

		expect(captured).toHaveLength(3)
		expect((captured[0]!.body as { etags: string[] }).etags).toHaveLength(1000)
		expect((captured[2]!.body as { etags: string[] }).etags).toHaveLength(500)
		expect(result.pages).toBe(6)
	})

	it('401时抛出带状态码的错误', async () => {
		const { fetchImpl } = createFetch(() => Response.json({ error: 'no' }, { status: 401 }))
		const invalidator = createInvalidator({ ...baseOptions, fetchImpl })

		await expect(invalidator.invalidate({ all: true }, 'stale')).rejects.toThrow(InvalidateError)

		try {
			await invalidator.invalidate({ all: true }, 'stale')
		} catch (error) {
			expect((error as InvalidateError).status).toBe(401)
		}
	})

	it('连不上时抛出错误而不是静默失败', async () => {
		const invalidator = createInvalidator({
			...baseOptions,
			fetchImpl: () => Promise.reject(new TypeError('fetch failed')),
		})

		await expect(invalidator.invalidate({ all: true }, 'stale')).rejects.toThrow(/无法连接/u)
	})

	it('响应体不可解析也算成功（端点已排队）', async () => {
		const invalidator = createInvalidator({
			...baseOptions,
			fetchImpl: () => Promise.resolve(new Response('not json', { status: 200 })),
		})

		const result = await invalidator.invalidate({ etags: ['a'] }, 'refresh')

		expect(result.etags).toBe(0)
		expect(result.mode).toBe('refresh')
	})

	it('没有任何范围时报编程错误', async () => {
		const { fetchImpl } = createFetch()
		const invalidator = createInvalidator({ ...baseOptions, fetchImpl })

		await expect(invalidator.invalidate({ etags: [] }, 'stale')).rejects.toThrow(TypeError)
	})
})

describe('createDisabledInvalidator', () => {
	it('未配置端点时只记日志，不抛错', async () => {
		const invalidator = createDisabledInvalidator(silentLog)

		expect(invalidator.enabled).toBe(false)
		await expect(invalidator.invalidate({ all: true }, 'stale')).resolves.toMatchObject({
			all: true,
			queued: 0,
		})
	})
})

import { describe, expect, it } from 'vitest'

import { createApp } from '../src/app'
import { loadConfig } from '../src/config'
import {
	createFakeEtagStore,
	createFakeIslandRenderer,
	createTestCatalog,
	silentLog,
} from './helpers'

function createTestApp() {
	const store = createFakeEtagStore()
	const app = createApp({
		config: { ...loadConfig({}), renderBudgetMs: 500 },
		catalog: createTestCatalog(),
		renderIsland: createFakeIslandRenderer(),
		etagStore: store,
		log: silentLog,
	})

	return { app, store }
}

function renderRequest(body: unknown, headers: Record<string, string> = {}) {
	return new Request('http://localhost/api/v0/render', {
		method: 'POST',
		headers: {
			'content-type': 'application/json',
			'x-component-protocol-version': '1.0',
			...headers,
		},
		body: JSON.stringify(body),
	})
}

const oneComponent = {
	contentLanguage: 'zh-hans',
	components: [{ id: 'c1', use: 'TestCard', props: { title: 'hello' } }],
}

describe('POST /api/v0/render', () => {
	it('返回200、JSON数组与协议版本头', async () => {
		const { app } = createTestApp()
		const response = await app.fetch(renderRequest(oneComponent))

		expect(response.status).toBe(200)
		expect(response.headers.get('content-type')).toMatch(/^application\/json/u)
		expect(response.headers.get('x-component-protocol-version')).toBe('1.0')

		const body = (await response.json()) as { id: string; success: boolean; etag: string }[]
		expect(body).toHaveLength(1)
		expect(body[0]?.id).toBe('c1')
		expect(body[0]?.success).toBe(true)
		expect(body[0]?.etag).toMatch(/^TestCard:sha256:/u)
	})

	it('三个位置对应岛的 head/html/bodyEnd', async () => {
		const { app } = createTestApp()
		const response = await app.fetch(renderRequest(oneComponent))
		const [first] = (await response.json()) as {
			content: { inPlace?: string; head?: string; body?: string }
		}[]

		expect(first?.content.inPlace).toContain('<p>hello/0</p>')
		expect(first?.content.head).toContain('<style>')
		expect(first?.content.body).toContain('<script>')
	})

	it('一次多个组件，结果按id对回', async () => {
		const { app } = createTestApp()
		const response = await app.fetch(
			renderRequest({
				contentLanguage: 'zh-hans',
				components: [
					{ id: 'c1', use: 'TestCard', props: { title: 'a' } },
					{ id: 'c2', use: 'TestCard', props: { title: 'b' } },
					{ id: 'c3', use: 'Nope', props: {} },
				],
			}),
		)

		const body = (await response.json()) as {
			id: string
			success: boolean
			content: { inPlace?: string }
		}[]

		expect(response.status).toBe(200)
		expect(body.map((item) => item.id)).toEqual(['c1', 'c2', 'c3'])
		expect(body[2]?.success).toBe(false)
	})
})

describe('POST /api/v0/render：协议版本', () => {
	it('缺少协议版本头时返回400', async () => {
		const { app } = createTestApp()
		const response = await app.fetch(
			new Request('http://localhost/api/v0/render', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(oneComponent),
			}),
		)

		expect(response.status).toBe(400)
		expect((await response.json()) as { error: string }).toMatchObject({
			error: 'unsupported protocol version',
		})
	})

	it('主版本不同返回400', async () => {
		const { app } = createTestApp()
		const response = await app.fetch(
			renderRequest(oneComponent, { 'x-component-protocol-version': '2.0' }),
		)

		expect(response.status).toBe(400)
	})

	it('小版本不同仍可通信', async () => {
		const { app } = createTestApp()
		const response = await app.fetch(
			renderRequest(oneComponent, { 'x-component-protocol-version': '1.7' }),
		)

		expect(response.status).toBe(200)
	})

	it('请求体不合规时返回非200', async () => {
		const { app } = createTestApp()

		const missingComponents = await app.fetch(renderRequest({ contentLanguage: 'zh-hans' }))
		expect(missingComponents.status).not.toBe(200)

		const badJSON = await app.fetch(
			new Request('http://localhost/api/v0/render', {
				method: 'POST',
				headers: {
					'content-type': 'application/json',
					'x-component-protocol-version': '1.0',
				},
				body: '{not json',
			}),
		)
		expect(badJSON.status).not.toBe(200)
	})
})

describe('POST /api/v0/render：跨域与副作用', () => {
	it('跨域请求带CORS头（开发预览用）', async () => {
		const { app } = createTestApp()
		const response = await app.fetch(
			renderRequest(oneComponent, { origin: 'http://localhost:5173' }),
		)

		expect(response.headers.get('access-control-allow-origin')).toBe('http://localhost:5173')
	})

	it('etag会写进store', async () => {
		const { app, store } = createTestApp()
		await app.fetch(renderRequest(oneComponent))

		expect(store.etags.size).toBe(1)
	})
})

describe('GET /healthz', () => {
	it('返回ok', async () => {
		const { app } = createTestApp()
		const response = await app.fetch(new Request('http://localhost/healthz'))

		expect(response.status).toBe(200)
		expect(await response.json()).toEqual({ status: 'ok' })
	})
})

describe('GET /api/v0/components', () => {
	it('列出组件名与说明', async () => {
		const { app } = createTestApp()
		const response = await app.fetch(new Request('http://localhost/api/v0/components'))

		expect(response.status).toBe(200)
		expect(await response.json()).toEqual({
			components: [{ name: 'TestCard', description: undefined }],
		})
	})
})

describe('未知路径', () => {
	it('404', async () => {
		const { app } = createTestApp()
		const response = await app.fetch(new Request('http://localhost/nope'))

		expect(response.status).toBe(404)
	})
})

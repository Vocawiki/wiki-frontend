import { describe, expect, it } from 'vitest'

import { computeEtag, computeIslandId, hashProps } from '../src/render/etag'
import { renderComponent } from '../src/render/render-component'
import type { TrustedHtmlString } from '../src/types'
import {
	createEmptyReport,
	createFakeEtagStore,
	createFakeIslandRenderer,
	createTestCatalog,
	silentLog,
} from './helpers'

const request = (props: Record<string, unknown>, use = 'TestCard') => ({
	id: 'c1',
	use,
	props,
})

async function renderWith(
	options: {
		props?: Record<string, unknown>
		use?: string
		budgetMs?: number
		store?: ReturnType<typeof createFakeEtagStore>
		renderer?: ReturnType<typeof createFakeIslandRenderer>
	} = {},
) {
	const store = options.store ?? createFakeEtagStore()
	const renderIsland = options.renderer ?? createFakeIslandRenderer()
	const signal = AbortSignal.timeout(options.budgetMs ?? 500)

	const result = await renderComponent({
		request: request(options.props ?? { title: 'hello' }, options.use),
		contentLanguage: 'zh-hans',
		catalog: createTestCatalog(),
		renderIsland,
		etagStore: store,
		signal,
		log: silentLog,
	})

	return { result, store, renderIsland }
}

describe('renderComponent', () => {
	it('把岛的三个片段映射到 inPlace/head/body，并算出etag', async () => {
		const { result } = await renderWith()

		expect(result.success).toBe(true)
		expect(result.id).toBe('c1')
		expect(result.content.inPlace).toBe('<p>hello/0</p>')
		expect(result.content.head).toContain('<style>')
		expect(result.content.body).toContain('<script>')
		expect(result.etag).toBe(computeEtag('TestCard', result.content))
		expect(result.metrics?.timeCostMs).toBeGreaterThanOrEqual(0)
	})

	it('交给渲染器的是schema解析后的props与稳定的岛id', async () => {
		const { renderIsland } = await renderWith({ props: { title: 'hello' } })

		expect(renderIsland.calls).toHaveLength(1)
		expect(renderIsland.calls[0]?.props).toEqual({ title: 'hello', count: 0 })
		expect(renderIsland.calls[0]?.id).toBe(
			computeIslandId('TestCard', 'zh-hans', { title: 'hello', count: 0 }),
		)
	})

	it('同一份输入总是同一个岛id（页面缓存后注水才对得上）', async () => {
		const first = await renderWith()
		const second = await renderWith()

		expect(first.renderIsland.calls[0]?.id).toBe(second.renderIsland.calls[0]?.id)
	})

	it('把etag按 etag:组件名:props哈希 存起来，哈希基于解析后的props', async () => {
		const { result, store } = await renderWith()

		const key = `TestCard:${hashProps('zh-hans', { title: 'hello', count: 0 })}`
		expect(store.etags.get(key)?.etag).toBe(result.etag)
	})
})

describe('renderComponent：失败处理', () => {
	it('未知组件：成功标记为false，但仍有可插入的content与提示', async () => {
		const { result } = await renderWith({ use: 'Missing' })

		expect(result.success).toBe(false)
		expect(result.content.inPlace).toContain('Missing')
		expect(result.warning).toContain('未知组件')
		expect(result.etag.startsWith('unknown:sha256:')).toBe(true)
	})

	it('props不合法：指出是哪个字段', async () => {
		const { result } = await renderWith({ props: { title: '' } })

		expect(result.success).toBe(false)
		expect(result.warning).toContain('props不合法')
		expect(result.warning).toContain('title')
	})

	it('props里有不认识的字段时直接忽略（不可信输入只取schema声明的部分）', async () => {
		const { result, renderIsland } = await renderWith({
			props: { title: 'hello', count: 1, extra: '<script>' },
		})

		expect(result.success).toBe(true)
		expect(renderIsland.calls[0]?.props).toEqual({ title: 'hello', count: 1 })
	})

	it('渲染抛错：转成失败的组件结果，不影响别的组件', async () => {
		const renderer = createFakeIslandRenderer()
		renderer.failure = new Error('数据库炸了')

		const { result } = await renderWith({ renderer })

		expect(result.success).toBe(false)
		expect(result.warning).toContain('数据库炸了')
		expect(result.content.inPlace).toContain('暂时不可用')
	})

	it('超过截止时间就放弃，快速失败', async () => {
		const renderer = createFakeIslandRenderer()
		renderer.hang = true

		const startedAt = Date.now()
		const { result } = await renderWith({ renderer, budgetMs: 120 })
		const elapsed = Date.now() - startedAt

		expect(result.success).toBe(false)
		expect(result.warning).toMatch(/超时/u)
		expect(elapsed).toBeLessThan(1000)
	})

	it('已中止的signal直接失败', async () => {
		const renderIsland = createFakeIslandRenderer()

		const result = await renderComponent({
			request: request({ title: 'hello' }),
			contentLanguage: 'zh-hans',
			catalog: createTestCatalog(),
			renderIsland,
			etagStore: createFakeEtagStore(),
			signal: AbortSignal.abort(),
			log: silentLog,
		})

		expect(result.success).toBe(false)
		expect(result.warning).toMatch(/超时/u)
	})
})

describe('renderComponent：ETag与报告', () => {
	it('写etag失败不影响本次渲染', async () => {
		const store = createFakeEtagStore()
		store.failOnWrite = new Error('Redis挂了')

		const { result } = await renderWith({ store })

		expect(result.success).toBe(true)
		expect(store.etags.size).toBe(0)
	})

	it('组件声明的warning与associations进入响应', async () => {
		const renderer = createFakeIslandRenderer((options) => {
			const report = createEmptyReport()
			report.warning.push('草稿状态下缺少数据')
			report.associations.linkedPages.add('Main Page')
			report.associations.categories.add('News')

			return {
				report,
				html: `<p>${options.id}</p>` as TrustedHtmlString,
			}
		})

		const { result } = await renderWith({ renderer })

		expect(result.warning).toBe('草稿状态下缺少数据')
		expect(result.associations).toEqual({ linkedPages: ['Main Page'], categories: ['News'] })
	})

	it('没有声明关联时不输出空的associations', async () => {
		const { result } = await renderWith()

		expect(result.associations).toBeUndefined()
	})
})

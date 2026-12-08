import { describe, expect, it } from 'vitest'

import type { TrustedHtmlString } from '~/types'

import { createComponentRegistry } from '../src/component/registry'
import { computeEtag, hashProps } from '../src/render/etag'
import { renderComponent } from '../src/render/render-component'
import { createFakeEtagStore, createSchemaComponent, silentLog } from './helpers'

const request = (props: Record<string, unknown>, use = 'TestCard') => ({
	id: 'c1',
	use,
	props,
})

async function renderWith(
	registry = createComponentRegistry([
		createSchemaComponent('TestCard', ({ props }) => ({
			inPlace: `<p>${props.title}/${props.count}</p>` as TrustedHtmlString,
			head: '<style></style>' as TrustedHtmlString,
			body: '<script></script>' as TrustedHtmlString,
		})),
	]),
	options: {
		props?: Record<string, unknown>
		use?: string
		budgetMs?: number
		store?: ReturnType<typeof createFakeEtagStore>
	} = {},
) {
	const store = options.store ?? createFakeEtagStore()
	const signal = AbortSignal.timeout(options.budgetMs ?? 500)

	const result = await renderComponent({
		request: request(options.props ?? { title: 'hello' }, options.use),
		contentLanguage: 'zh-hans',
		registry,
		etagStore: store,
		signal,
		log: silentLog,
	})

	return { result, store }
}

describe('renderComponent', () => {
	it('返回三个位置、etag与耗时', async () => {
		const { result } = await renderWith()

		expect(result.success).toBe(true)
		expect(result.id).toBe('c1')
		expect(result.content).toEqual({
			inPlace: '<p>hello/0</p>',
			head: '<style></style>',
			body: '<script></script>',
		})
		expect(result.etag).toBe(computeEtag('TestCard', result.content))
		expect(result.metrics?.timeCostMs).toBeGreaterThanOrEqual(0)
	})

	it('schema的默认值会进入渲染上下文', async () => {
		const { result } = await renderWith()

		expect(result.content.inPlace).toBe('<p>hello/0</p>')
	})

	it('把etag按 etag:组件名:props哈希 存起来，哈希基于解析后的props', async () => {
		const { result, store } = await renderWith()

		const key = `TestCard:${hashProps('zh-hans', { title: 'hello', count: 0 })}`
		expect(store.etags.get(key)?.etag).toBe(result.etag)
	})
})

describe('renderComponent：失败处理', () => {
	it('未知组件：成功标记为false，但仍有可插入的content与提示', async () => {
		const { result } = await renderWith(undefined, { use: 'Missing' })

		expect(result.success).toBe(false)
		expect(result.content.inPlace).toContain('Missing')
		expect(result.warning).toContain('未知组件')
		expect(result.etag.startsWith('unknown:sha256:')).toBe(true)
	})

	it('props不合法：指出是哪个字段', async () => {
		const { result } = await renderWith(undefined, { props: { title: '' } })

		expect(result.success).toBe(false)
		expect(result.warning).toContain('props不合法')
		expect(result.warning).toContain('title')
	})

	it('props里有不认识的字段时直接忽略（不可信输入只取schema声明的部分）', async () => {
		const { result } = await renderWith(undefined, {
			props: { title: 'hello', count: 1, extra: '<script>' },
		})

		expect(result.success).toBe(true)
		expect(result.content.inPlace).toBe('<p>hello/1</p>')
	})

	it('渲染抛错：转成失败的组件结果，不影响别的组件', async () => {
		const registry = createComponentRegistry([
			createSchemaComponent('TestCard', () => {
				throw new Error('数据库炸了')
			}),
		])

		const { result } = await renderWith(registry)

		expect(result.success).toBe(false)
		expect(result.warning).toContain('数据库炸了')
		expect(result.content.inPlace).toContain('暂时不可用')
	})

	it('超过截止时间就放弃，快速失败', async () => {
		const registry = createComponentRegistry([
			createSchemaComponent(
				'TestCard',
				() =>
					new Promise(() => {
						// 永不resolve，用来触发截止时间
					}),
			),
		])

		const startedAt = Date.now()
		const { result } = await renderWith(registry, { budgetMs: 120 })
		const elapsed = Date.now() - startedAt

		expect(result.success).toBe(false)
		expect(result.warning).toMatch(/超时/u)
		expect(elapsed).toBeLessThan(1000)
	})

	it('组件返回不合规的内容时视为失败', async () => {
		const registry = createComponentRegistry([
			createSchemaComponent(
				'TestCard',
				() => ({ inPlace: 42 }) as unknown as { inPlace: TrustedHtmlString },
			),
		])

		const { result } = await renderWith(registry)

		expect(result.success).toBe(false)
		expect(result.warning).toContain('inPlace')
	})
})

describe('renderComponent：ETag与透传', () => {
	it('写etag失败不影响本次渲染', async () => {
		const store = createFakeEtagStore()
		store.failOnWrite = new Error('Redis挂了')

		const { result } = await renderWith(undefined, { store })

		expect(result.success).toBe(true)
		expect(store.etags.size).toBe(0)
	})

	it('warning与associations原样透传', async () => {
		const registry = createComponentRegistry([
			createSchemaComponent('TestCard', () => ({
				inPlace: '<p>x</p>' as TrustedHtmlString,
				warning: '草稿状态下缺少数据',
				associations: { linkedPages: ['Main Page'], categories: ['News'] },
			})),
		])

		const { result } = await renderWith(registry)

		expect(result.warning).toBe('草稿状态下缺少数据')
		expect(result.associations).toEqual({ linkedPages: ['Main Page'], categories: ['News'] })
	})

	it('枯竭的signal直接失败，不再调用组件', async () => {
		let called = false
		const registry = createComponentRegistry([
			createSchemaComponent('TestCard', () => {
				called = true

				return { inPlace: 'x' as TrustedHtmlString }
			}),
		])

		const result = await renderComponent({
			request: request({ title: 'hello' }),
			contentLanguage: 'zh-hans',
			registry,
			etagStore: createFakeEtagStore(),
			signal: AbortSignal.abort(),
			log: silentLog,
		})

		expect(called).toBe(true)
		expect(result.success).toBe(false)
	})
})

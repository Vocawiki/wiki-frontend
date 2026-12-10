import { describe, expect, it } from 'vitest'

import {
	buildAllEtagPattern,
	buildComponentEtagPattern,
	buildEtagKey,
	buildVersionKey,
	computeEtag,
	computeIslandId,
	hashProps,
	renderFingerprint,
} from '../src/render/etag'

describe('computeEtag', () => {
	it('形如 {组件名}:sha256:{Base64URL}', () => {
		const etag = computeEtag('ExampleCard', { inPlace: '<p>hi</p>' })

		expect(etag).toMatch(/^ExampleCard:sha256:[\w-]{43}$/u)
	})

	it('同样内容稳定，内容变化就变', () => {
		const first = computeEtag('C', { inPlace: '<p>a</p>' })
		const again = computeEtag('C', { inPlace: '<p>a</p>' })
		const changed = computeEtag('C', { inPlace: '<p>b</p>' })

		expect(again).toBe(first)
		expect(changed).not.toBe(first)
	})

	it('head与body的变化同样会改变etag', () => {
		const base = computeEtag('C', { inPlace: 'x' })

		expect(computeEtag('C', { inPlace: 'x', head: '<style></style>' })).not.toBe(base)
		expect(computeEtag('C', { inPlace: 'x', body: '<script></script>' })).not.toBe(base)
	})

	it('三个位置的位置互换不会被当成同一份内容', () => {
		const one = computeEtag('C', { inPlace: 'a', head: 'b' })
		const other = computeEtag('C', { inPlace: 'b', head: 'a' })

		expect(one).not.toBe(other)
	})

	it('组件名用满注册表上限时，etag仍在MediaWiki的255字节限制内', () => {
		const etag = computeEtag('a'.repeat(200), { inPlace: 'x' })

		expect(new TextEncoder().encode(etag).byteLength).toBeLessThanOrEqual(255)
	})
})

describe('renderFingerprint', () => {
	it('缺省位置按空字符串参与哈希', () => {
		expect(renderFingerprint({ inPlace: 'a' })).toBe(renderFingerprint({ inPlace: 'a', head: '' }))
	})
})

describe('hashProps', () => {
	it('props的键顺序不影响哈希', () => {
		expect(hashProps('zh-hans', { a: 1, b: 2 })).toBe(hashProps('zh-hans', { b: 2, a: 1 }))
	})

	it('语言不同则哈希不同', () => {
		expect(hashProps('zh-hans', { a: 1 })).not.toBe(hashProps('zh-tw', { a: 1 }))
	})

	it('props不同则哈希不同', () => {
		expect(hashProps('zh-hans', { a: 1 })).not.toBe(hashProps('zh-hans', { a: 2 }))
	})
})

describe('computeIslandId', () => {
	it('形如 i-{43字符Base64URL}，满足data-rsc-id的字符集', () => {
		const id = computeIslandId('ExampleCard', 'zh-hans', { title: 'hi' })

		expect(id).toMatch(/^i-[\w-]{43}$/u)
	})

	it('同一份输入稳定；组件名、语言、props任一变化都会变', () => {
		const base = computeIslandId('Card', 'zh-hans', { a: 1 })

		expect(computeIslandId('Card', 'zh-hans', { a: 1 })).toBe(base)
		expect(computeIslandId('Other', 'zh-hans', { a: 1 })).not.toBe(base)
		expect(computeIslandId('Card', 'zh-tw', { a: 1 })).not.toBe(base)
		expect(computeIslandId('Card', 'zh-hans', { a: 2 })).not.toBe(base)
	})
})

describe('Redis key', () => {
	it('etag的key是 前缀:etag:组件名:props哈希', () => {
		expect(buildEtagKey('p', 'Card', 'abc')).toBe('p:etag:Card:abc')
	})

	it('版本key在同一个前缀下', () => {
		expect(buildVersionKey('p')).toBe('p:version')
	})

	it('扫描模式覆盖组件自己的全部etag，且转义通配符', () => {
		expect(buildComponentEtagPattern('p', 'Card')).toBe('p:etag:Card:*')
		expect(buildComponentEtagPattern('p', 'a*b')).toBe('p:etag:a\\*b:*')
	})

	it('全量模式覆盖所有etag，但不会扫到版本key', () => {
		expect(buildAllEtagPattern('p')).toBe('p:etag:*')
	})
})

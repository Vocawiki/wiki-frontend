import { describe, expect, it } from 'vitest'

import {
	ComponentRegistryError,
	createComponentRegistry,
	isValidComponentName,
} from '../src/component/registry'
import { createSchemaComponent } from './helpers'

const ok = (name: string) => createSchemaComponent(name, () => ({ inPlace: name }))

describe('isValidComponentName', () => {
	it.each(['ExampleCard', 'example_card', 'a.b-c:d', '组件'])('接受%s', (name) => {
		expect(isValidComponentName(name)).toBe(true)
	})

	it.each(['', '1abc', '-abc', 'a b', 'a/b', 'a<b'])('拒绝%j', (name) => {
		expect(isValidComponentName(name)).toBe(false)
	})

	it('拒绝超过200字节的名字（要为etag的固定部分留空间）', () => {
		expect(isValidComponentName('a'.repeat(200))).toBe(true)
		expect(isValidComponentName('a'.repeat(201))).toBe(false)
		expect(isValidComponentName('组'.repeat(70))).toBe(false)
	})
})

describe('createComponentRegistry', () => {
	it('按名字索引', () => {
		const registry = createComponentRegistry([ok('A'), ok('B')])

		expect(registry.size).toBe(2)
		expect(registry.names()).toEqual(['A', 'B'])
		expect(registry.get('A')?.name).toBe('A')
		expect(registry.get('C')).toBeUndefined()
		expect(registry.has('B')).toBe(true)
	})

	it('名字重复时报错并指出是哪个', () => {
		expect(() => createComponentRegistry([ok('A'), ok('A')])).toThrow(ComponentRegistryError)

		try {
			createComponentRegistry([ok('A'), ok('A')])
		} catch (error) {
			expect((error as ComponentRegistryError).details).toContain('组件名“A”重复')
		}
	})

	it('名字不合法时报错', () => {
		try {
			createComponentRegistry([ok('1bad')])
			expect.unreachable('应当抛出')
		} catch (error) {
			expect((error as ComponentRegistryError).details[0]).toContain('不是合法的XML Name')
		}
	})

	it('没有任何组件也能建立注册表', () => {
		expect(createComponentRegistry([]).size).toBe(0)
	})
})

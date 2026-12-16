import { describe, expect, it } from 'vitest'

import { findIslandProblems, isValidIslandName } from '../src/islands/validate'

describe('isValidIslandName', () => {
	it.each(['ExampleCard', 'example_card', 'a.b-c:d', '组件'])('接受%s', (name) => {
		expect(isValidIslandName(name)).toBe(true)
	})

	it.each(['', '1abc', '-abc', 'a b', 'a/b', 'a<b'])('拒绝%j', (name) => {
		expect(isValidIslandName(name)).toBe(false)
	})

	it('拒绝超过200字节的名字（要为etag的固定部分留空间）', () => {
		expect(isValidIslandName('a'.repeat(200))).toBe(true)
		expect(isValidIslandName('a'.repeat(201))).toBe(false)
		expect(isValidIslandName('组'.repeat(70))).toBe(false)
	})
})

describe('findIslandProblems', () => {
	it('一切正常时没有问题', () => {
		expect(findIslandProblems(['A', 'B'], ['B', 'A'])).toEqual([])
	})

	it('(meta).ts与index.tsx必须成对出现', () => {
		const problems = findIslandProblems(['A', 'B'], ['A'])

		expect(problems).toEqual(['“B”有(meta).ts但没有index.tsx'])
		expect(findIslandProblems(['A'], ['A', 'C'])).toEqual(['“C”有index.tsx但没有(meta).ts'])
	})

	it('重复的组件名会被指出', () => {
		const problems = findIslandProblems(['A', 'A'], ['A', 'A'])

		expect(problems).toContain('组件名“A”重复')
	})

	it('名字不合法会被指出', () => {
		const problems = findIslandProblems(['1bad'], ['1bad'])

		expect(problems[0]).toContain('不是合法的XML Name')
	})

	it('没有组件时也算正常', () => {
		expect(findIslandProblems([], [])).toEqual([])
	})
})

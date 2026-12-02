// oxlint-disable typescript/no-deprecated typescript/no-dynamic-delete typescript/no-unsafe-assignment
/**
 * 这个脚本最初是为了将站点的[[MediaWiki:Gadgets-definition]]转换为`(meta).ts`，
 * 现在Gadgets-definition由本仓库接管了，这段代码没什么用了。但是留下来以供后人包括其他wiki的人参考。
 */

/* AnyScript，启动！ */

import assert from 'node:assert/strict'

import type { NonEmptyTuple } from 'type-fest'

import { SOURCE_DIR_GADGETS } from '@/scripts/config'

import type { GadgetsDefinition, GadgetsDefinitionNode } from './definition'
import type { ParsedGadgetMeta } from './types'

/**
 * 解析单个gadget的定义
 * @example
 * ```ts
 * const definition = '* Logout-confirm[ResourceLoader|default|type=general]|Logout-confirm.js'
 * const meta = gadgetMetaFromGadgetDefinition(definition)
 */
export function parseGadgetDefinition(definition: string): ParsedGadgetMeta {
	const match = definition.match(
		/^\*\s*(?<name>[A-Za-z][A-Za-z0-9\-_.]*)\s*\[(?<options>.+?)\]\s*\|\s*(?<pages>.+?)\s*$/u,
	)
	assert(match, `无法解析小工具定义：${definition}`)
	const groups = match.groups!
	const gadgetName = groups.name!
	const gadgetOptions = Object.fromEntries(
		groups.options!.split(/\s*\|\s*/gu).map((s) => {
			const kvMatch = s.match(/^(.+?)\s*=\s*(.+?)$/u)
			if (kvMatch) {
				return [kvMatch[1], { type: 'kv', value: kvMatch[2]! }]
			}
			return [s, { type: 'flag' }]
		}),
	) as Record<string, { type: 'flag' } | { type: 'kv'; value: string }>

	function parseList(optionName: string): string[] | undefined {
		const value = gadgetOptions[optionName]
		if (!value) return undefined
		assert(value.type === 'kv')
		return value.value.split(/\s*,\s*/gu)
	}

	function parseFlag(optionName: string): true | undefined {
		const value = gadgetOptions[optionName]
		if (!value) return undefined
		assert(value.type === 'flag')
		return true
	}

	function parseValue(optionName: string): string | undefined {
		const value = gadgetOptions[optionName]
		if (!value) return undefined
		assert(value.type === 'kv')
		return value.value
	}

	const gadgetPages = groups.pages!.split(/\s*\|\s*/gu)
	const meta = {
		name: gadgetName,
		dir: `${SOURCE_DIR_GADGETS}/${gadgetName}`,
		profile: { i18n: { zh: ['【请填写描述】'] } },
		pages: gadgetPages.map((page) => ({
			type: 'existing',
			name: page,
		})) as any,
		withResourceLoader: parseFlag('ResourceLoader') ?? false,
		defaultEnabled: parseFlag('default') ?? false,
		hidden: parseFlag('hidden'),
		type: parseValue('type') as any,
		packaged: parseFlag('package'),
		dependencies: parseList('dependencies'),
		peers: parseList('peers'),
		availableFor: {
			rights: parseList('rights') as any,
			skins: parseList('skins') as any,
			actions: parseList('actions') as any,
			categories: parseList('categories') as any,
			namespaces: (() => {
				const strings = parseList('namespaces')
				if (strings === undefined) return
				return strings.map((s) => Number.parseInt(s, 10)) as unknown as NonEmptyTuple<number>
			})(),
			contentModels: parseList('contentModels') as any,
			targets: parseList('targets') as any,
		},
		codexIcons: parseList('codexIcons'),
		supportsUrlLoad: (() => {
			const s = parseValue('supportsUrlLoad')
			if (s === undefined) return
			if (s === 'true') return true
			if (s === 'false') return false
			throw new Error('选项 `supportsUrlLoad` 的值未知')
		})(),
		topLoaded: parseFlag('topLoaded'),
		requiresES6: parseFlag('requiresES6'),
	} satisfies ParsedGadgetMeta
	deleteUndefinedOrEmptyObject(meta)
	return meta
}

function deleteUndefinedOrEmptyObject(o: object) {
	for (const [k, v] of Object.entries(o)) {
		if (Array.isArray(v)) {
			continue
		}
		const type = typeof v
		if (type === 'object') {
			deleteUndefinedOrEmptyObject(v as object)
			if (Object.entries(v as object).length === 0) {
				delete (o as Record<string, any>)[k]
			}
		} else if (type === 'undefined') {
			delete (o as Record<string, any>)[k]
		}
	}
}

/**
 * 解析[[MediaWiki:Gadgets-definition]]
 * @param content [[MediaWiki:Gadgets-definition]]中的内容
 * @returns 结构化数据
 */
export function parseGadgetsDefinition(content: string): GadgetsDefinition {
	return content
		.split('\n')
		.map((line): GadgetsDefinitionNode | null => {
			if (line.trim() === '') return null // 空白行

			if (line.startsWith('*')) {
				// 定义行
				return { type: 'gadget', meta: parseGadgetDefinition(line) }
			}

			const match = line.match(/^==\s*(.+?)\s*==\s*$/u)
			if (match) {
				// 标题行
				return { type: 'h2', text: match[1]! }
			}

			throw new Error(`无法识别的行：${line}`)
		})
		.filter((x) => x !== null)
}

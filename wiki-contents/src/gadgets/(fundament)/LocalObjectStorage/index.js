/**
 * 进入代码仓库前的贡献者见 https://voca.wiki/MediaWiki:Gadget-LocalObjectStorage.js?action=history
 */

/**
 * 结构化数据保存库。
 *
 * 它把值按其类型编码后存入`localStorage`，读取时再解码，因此可以保存
 * `undefined`、`bigint`、`Date`、`Set`、`Map`、`RegExp`等`JSON`无法直接表示的值。
 * @deprecated 即将弃用，请勿在新的小工具中使用
 */
// oxlint-disable typescript/no-unsafe-argument typescript/no-unsafe-return typescript/no-unsafe-call typescript/no-unsafe-member-access typescript/no-unsafe-assignment typescript/prefer-readonly -- 本文件是即将弃用的JavaScript小工具，未标注类型，`#keyPrefix`也只在构造器中赋值
;(() => {
	/** 内置的类型转换器，按顺序尝试 */
	const builtinTransformations = [
		{
			type: 'undefined',
			match: (value) => value === undefined,
			encode: () => 'undefined',
			// oxlint-disable-next-line unicorn/no-useless-undefined -- 必须返回`undefined`才能还原原值
			decode: () => undefined,
		},
		{
			type: 'bigint',
			match: (value) => typeof value === 'bigint',
			encode: String,
			decode: BigInt,
		},
		{
			type: 'date',
			match: (value) => value instanceof Date,
			encode: (value) => value.toISOString(),
			decode: (value) => new Date(value),
		},
		{
			type: 'set',
			match: (value) => value instanceof Set,
			encode: (value) => JSON.stringify([...value.values()]),
			decode: (value) => new Set(JSON.parse(value)),
		},
		{
			type: 'map',
			match: (value) => value instanceof Map,
			encode: (value) => JSON.stringify([...value.entries()]),
			decode: (value) => new Map(JSON.parse(value)),
		},
		{
			type: 'regexp',
			match: (value) => value instanceof RegExp,
			encode: String,
			// oxlint-disable-next-line eslint/require-unicode-regexp -- 需还原任意用户态正则，加`u`会改变其语义
			decode: (value) => new RegExp(value.slice(1, -1)),
		},
	]
	/** 由`LocalObjectStorage.plugins.transformations.add`追加的转换器 */
	const externalTransformations = []

	class LocalObjectStorage {
		#keyPrefix

		constructor(prefix = '') {
			if (prefix === 'default') {
				throw new Error(`LocalObjectStorage can't accept prefix "${prefix}".`)
			}
			if (prefix.includes('/')) {
				throw new Error(`LocalObjectStorage can't accept prefix "${prefix}" including "/".`)
			}
			this.#keyPrefix = `AnnTool-localObjectStorage/${prefix.length > 0 ? `${prefix}/` : 'default/'}`
		}

		get _keyPrefix() {
			return this.#keyPrefix
		}

		#getAllKeys() {
			return Object.keys(localStorage).filter((key) => key.startsWith(this.#keyPrefix))
		}

		getAllKeys() {
			return this.#getAllKeys().map((key) => key.replace(this.#keyPrefix, ''))
		}

		get length() {
			return this.#getAllKeys().length
		}

		getItem(key, fallback) {
			const value = localStorage.getItem(`${this.#keyPrefix}${key}`)
			if (value === null) {
				return fallback || value
			}
			for (const { type, decode } of [
				...builtinTransformations,
				...LocalObjectStorage.plugins.transformations.list,
			]) {
				if (type.includes('|')) {
					console.error(
						`LocalObjectStorage can't accept type name "${type}" including "|", skip...`,
					)
					continue
				}
				if (type === 'JSON') {
					console.error(`LocalObjectStorage can't accept type name "${type}", skip...`)
					continue
				}
				if (value.startsWith(`${type}|`)) {
					try {
						return decode(value.replace(`${type}|`, ''))
					} catch {
						console.error(
							`LocalObjectStorage can's transform value of key "${key}" to type "${type}" and skip...`,
						)
					}
				}
			}
			try {
				return JSON.parse(value.replace('JSON|', ''))
			} catch (error) {
				console.error(
					`LocalObjectStorage can's transform value of key "${key}" to JSON and return \`undefined\`...`,
					error,
				)
				// oxlint-disable-next-line unicorn/no-useless-undefined -- 与原实现一致，读取失败时返回`undefined`
				return undefined
			}
		}

		setItem(key, value) {
			for (const { type, match, encode } of [
				...builtinTransformations,
				...LocalObjectStorage.plugins.transformations.list,
			]) {
				if (type.includes('|')) {
					console.error(
						`LocalObjectStorage can't accept type name "${type}" including "|", skip...`,
					)
					continue
				}
				if (type === 'JSON') {
					console.error(`LocalObjectStorage can't accept type name "${type}", skip...`)
					continue
				}
				if (match(value)) {
					try {
						localStorage.setItem(`${this.#keyPrefix}${key}`, `${type}|${encode(value)}`)
						return
					} catch (error) {
						console.error(
							`LocalObjectStorage can's transform value of key "${key}" from type "${type}" and skip...`,
							error,
						)
					}
				}
			}
			try {
				localStorage.setItem(`${this.#keyPrefix}${key}`, `JSON|${JSON.stringify(value)}`)
			} catch (error) {
				console.error(
					`LocalObjectStorage can's transform value of key "${key}" from JSON and skip...`,
					error,
				)
			}
		}

		removeItem(key) {
			localStorage.removeItem(`${this.#keyPrefix}${key}`)
		}

		clear() {
			for (const key of this.#getAllKeys()) {
				localStorage.removeItem(key)
			}
			// 原实现如此：`length`只有取值器，严格模式下赋值会抛错
			this.length = 0
		}

		key(index) {
			return this.#getAllKeys()[index]
		}

		static plugins = {
			transformations: {
				get list() {
					return externalTransformations.map((transformation) =>
						Object.assign(Object.create(null), transformation),
					)
				},
				add: ({ type, match, decode, encode }) => {
					if (type.includes('|')) {
						console.error(
							`LocalObjectStorage can't accept type name "${type}" including "|", skip...`,
						)
						return false
					}
					if (['JSON'].includes(type)) {
						console.error(`LocalObjectStorage can't accept type name "${type}", skip...`)
						return false
					}
					if (
						[...builtinTransformations, ...LocalObjectStorage.plugins.transformations.list].some(
							(transformation) => transformation.type === type,
						)
					) {
						console.error(`LocalObjectStorage can't accept duplicated type name "${type}", skip...`)
						return false
					}
					if (
						typeof match !== 'function' ||
						typeof decode !== 'function' ||
						typeof encode !== 'function'
					) {
						console.error(
							`LocalObjectStorage can't accept broken transformation [ type: "${type}", match: ${typeof match}, decode: ${typeof decode}, encode: ${typeof encode} ], skip...`,
						)
						return false
					}
					externalTransformations.push({ type, match, decode, encode })
					return true
				},
			},
		}
	}

	window.LocalObjectStorage = LocalObjectStorage
})()

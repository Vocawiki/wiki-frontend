import { MAX_REGISTERED_COMPONENT_NAME_BYTES } from '../protocol/constants'
import type { RegisteredComponent } from './define'

/**
 * XML Name：字母、`_`、`:` 开头，其后可以是字母、数字、`-`、`.`、`_`、`:`。
 * MediaWiki只接受这样形状的 `use`，不合法的名字也进不来。
 */
const COMPONENT_NAME_PATTERN = /^[\p{L}_:][\p{L}\p{N}\p{M}_\-.:]*$/u

export interface ComponentRegistry {
	readonly size: number
	readonly get: (name: string) => RegisteredComponent | undefined
	readonly has: (name: string) => boolean
	readonly names: () => readonly string[]
	readonly list: () => readonly RegisteredComponent[]
}

export class ComponentRegistryError extends Error {
	override readonly name = 'ComponentRegistryError'

	readonly details: readonly string[]

	constructor(message: string, details: readonly string[] = []) {
		super(message)
		this.details = details
	}
}

export function isValidComponentName(name: string): boolean {
	if (!COMPONENT_NAME_PATTERN.test(name)) return false

	return new TextEncoder().encode(name).byteLength <= MAX_REGISTERED_COMPONENT_NAME_BYTES
}

/**
 * 建立组件注册表，启动时就校验名字，避免名字写错直到线上才发现。
 */
export function createComponentRegistry(
	definitions: readonly RegisteredComponent[],
): ComponentRegistry {
	const byName = new Map<string, RegisteredComponent>()
	const problems: string[] = []

	for (const definition of definitions) {
		if (!isValidComponentName(definition.name)) {
			problems.push(`组件名“${definition.name}”不是合法的XML Name，或超过255字节`)
			continue
		}

		if (byName.has(definition.name)) {
			problems.push(`组件名“${definition.name}”重复`)
			continue
		}

		byName.set(definition.name, definition)
	}

	if (problems.length > 0) {
		throw new ComponentRegistryError('组件定义不合法', problems)
	}

	const names = [...byName.keys()]

	return {
		size: byName.size,
		get: (name) => byName.get(name),
		has: (name) => byName.has(name),
		names: () => names,
		list: () => [...byName.values()],
	}
}

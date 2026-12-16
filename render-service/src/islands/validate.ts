import { MAX_REGISTERED_COMPONENT_NAME_BYTES } from '../protocol/constants'

/**
 * XML Name：字母、`_`、`:` 开头，其后可以是字母、数字、`-`、`.`、`_`、`:`。
 * MediaWiki只接受这样形状的 `use`。
 */
const ISLAND_NAME_PATTERN = /^[\p{L}_:][\p{L}\p{N}\p{M}_\-.:]*$/u

export function isValidIslandName(name: string): boolean {
	if (!ISLAND_NAME_PATTERN.test(name)) return false

	return new TextEncoder().encode(name).byteLength <= MAX_REGISTERED_COMPONENT_NAME_BYTES
}

/**
 * 检查「props定义」与「React组件」是否一一对应、名字是否合法。
 * 返回问题列表（空数组表示没问题），由启动流程决定怎么处理。
 */
export function findIslandProblems(
	manifestNames: readonly string[],
	componentNames: readonly string[],
): string[] {
	const problems: string[] = []

	for (const name of manifestNames) {
		if (!isValidIslandName(name)) {
			problems.push(`组件名“${name}”不是合法的XML Name，或超过255字节`)
		}
	}

	const duplicates = manifestNames.filter((name, index) => manifestNames.indexOf(name) !== index)
	for (const name of new Set(duplicates)) {
		problems.push(`组件名“${name}”重复`)
	}

	const withComponent = new Set(componentNames)
	for (const name of manifestNames) {
		if (!withComponent.has(name)) {
			problems.push(`“${name}”有(meta).ts但没有index.tsx`)
		}
	}

	const withManifest = new Set(manifestNames)
	for (const name of componentNames) {
		if (!withManifest.has(name)) {
			problems.push(`“${name}”有index.tsx但没有(meta).ts`)
		}
	}

	return problems
}

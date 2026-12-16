import { createIslandCatalog } from './catalog'
import type { IslandPropsDefinition } from './define'
import type { IslandCatalog, IslandCatalogEntry } from './types'

/**
 * 组件清单：`src/islands/components/<组件名>/(meta).ts` 的目录名就是组件名。
 *
 * 这个模块**不引入React组件**，所以 `dev-preview` 可以直接 import 它拿schema生成表单；
 * 组件本身由 `registry.tsx` 在服务端按需组装。
 */
const modules = import.meta.glob<{ default: IslandPropsDefinition }>(
	'./components/*/\\(meta\\).ts',
	{
		eager: true,
	},
)

function nameFromPath(path: string): string {
	return path.split('/').at(-2) ?? path
}

export const islandManifest: readonly IslandCatalogEntry[] = Object.entries(modules)
	.map(([path, module]): IslandCatalogEntry => {
		const definition = module.default

		return {
			name: nameFromPath(path),
			description: definition.description,
			props: definition.props,
		}
	})
	.sort((a, b) => a.name.localeCompare(b.name))

export const islandCatalog: IslandCatalog = createIslandCatalog(islandManifest)

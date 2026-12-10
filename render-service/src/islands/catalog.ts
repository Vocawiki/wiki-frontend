import type { IslandCatalog, IslandCatalogEntry } from './types'

/** 把清单包装成按名字查找的目录（与Vite无关，方便测试直接构造） */
export function createIslandCatalog(entries: readonly IslandCatalogEntry[]): IslandCatalog {
	const byName = new Map(entries.map((entry) => [entry.name, entry]))

	return {
		get: (name) => byName.get(name),
		names: () => [...byName.keys()],
		list: () => [...byName.values()],
	}
}

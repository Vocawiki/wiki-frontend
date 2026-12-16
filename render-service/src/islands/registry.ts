import type { ComponentType } from 'react'

import type { IslandProps } from './types'

/**
 * 岛表：`src/islands/components/<组件名>/index.tsx` 的默认导出就是该岛的React组件。
 * 用 eager glob 让所有岛都静态进入 rsc bundle；组件里的 `"use client"` 部分仍会被切成客户端 chunk。
 */
type IslandComponent = ComponentType<Record<string, unknown> & IslandProps>

const modules = import.meta.glob<{ default: IslandComponent }>('./components/*/index.tsx', {
	eager: true,
})

const registry = new Map<string, IslandComponent>()

for (const [path, module] of Object.entries(modules)) {
	const name = path.split('/').at(-2) ?? path
	registry.set(name, module.default)
}

export function getIslandComponent(name: string): IslandComponent | undefined {
	return registry.get(name)
}

export function listIslandComponentNames(): string[] {
	return [...registry.keys()].sort()
}

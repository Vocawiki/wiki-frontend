/**
 * `@vocawiki/render-service` 的对外入口，供 `dev-preview` 使用。
 *
 * 这里**不引入React组件与服务端运行时**（Redis、Elysia 等），所以可以进浏览器包：
 * - `islandCatalog` / `islandManifest`：组件名、说明、props schema（纯zod）
 * - `createRenderClient`：Eden Treaty 客户端
 */
export { createRenderClient, type RenderClient } from './client'
export { islandCatalog } from './islands/manifest'
export type {
	IslandCatalog,
	IslandCatalogEntry,
	IslandEnvironment,
	IslandProps,
	IslandRenderOptions,
	IslandRenderResult,
	IslandReport,
} from './islands/types'
export type { ComponentAssociations, ComponentContent, ComponentResult } from './protocol/types'

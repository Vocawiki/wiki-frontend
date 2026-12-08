/**
 * `@vocawiki/render-service` 的对外入口。
 *
 * 服务本身从 `src/main.ts` 启动；这个文件供其他包（`dev-preview`）取组件定义与HTTP类型。
 * 注意这里不要引入服务端的运行时模块（Redis、Elysia等），否则开发预览会把它们打进浏览器包。
 */
export type { RenderServiceApp } from './app'
export type {
	ComponentAssociations,
	RegisteredComponent,
	RenderContext,
	RenderOutput,
} from './component/define'
export { defineComponent } from './component/define'
export { createRenderClient, type RenderClient } from './client'
export { components } from './components'
export type { ComponentContent, ComponentResult } from './protocol/types'

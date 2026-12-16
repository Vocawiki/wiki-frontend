import type * as z from 'zod'

import type { TrustedHtmlString } from '../types'

/** 组件通过 {@linkcode IslandEnvironment.associate} 声明的东西，最终会进入响应的 `warning` / `associations` */
export interface IslandReport {
	warning: string[]
	readonly associations: {
		linkedPages: Set<string>
		externalLinks: Set<string>
		categories: Set<string>
		usedFiles: Set<string>
	}
}

/**
 * 渲染期由服务提供、随 `island` prop 传给组件的环境。
 *
 * RSC 环境里没有 `createContext`（react-server build 不导出），
 * 所以不用 React context，直接作为 prop 传入；需要它的组件把它写进自己的 props 类型即可。
 */
export interface IslandEnvironment {
	/** 页面内容语言 */
	readonly language: string
	/** 给正在预览的编辑者的一句提示（纯文本） */
	readonly warn: (message: string) => void
	/** 声明本页"看起来"链入了哪些页面/外链/分类/文件 */
	readonly associate: (associations: {
		readonly linkedPages?: readonly string[]
		readonly externalLinks?: readonly string[]
		readonly categories?: readonly string[]
		readonly usedFiles?: readonly string[]
	}) => void
}

/** 组件可选的props：把 `island` 加进自己的props类型就能拿到环境 */
export interface IslandProps {
	readonly island: IslandEnvironment
}

export interface IslandRenderOptions {
	/** 组件名，即 `src/islands/components/<组件名>/` 的目录名 */
	readonly component: string
	/** 已经过schema校验的props */
	readonly props: Record<string, unknown>
	readonly contentLanguage: string
	/**
	 * 岛的id，会写进 `data-rsc-id` 与注入脚本。
	 * 由调用方给一个**稳定**值（同一份props总是同一个id），页面被缓存后注水才对得上。
	 */
	readonly id: string
}

export interface IslandRenderResult {
	readonly id: string
	/** 插到 `</head>` 之前：容器样式重置、客户端入口、资源预加载 */
	readonly head: TrustedHtmlString
	/** 插到组件位置：注水前就是完整的SSR HTML */
	readonly html: TrustedHtmlString
	/** 插到 `</body>` 之前：内联Flight payload，供客户端按id注水 */
	readonly bodyEnd: TrustedHtmlString
	readonly report: IslandReport
}

/** 渲染单岛的能力。`src/islands/render.tsx` 提供真实实现，测试里可以替换。 */
export type IslandRenderer = (options: IslandRenderOptions) => Promise<IslandRenderResult>

/** 组件清单里的一项：props schema（+说明），不含React组件本身，可以进浏览器包 */
export interface IslandCatalogEntry {
	readonly name: string
	readonly description?: string
	readonly props: z.ZodObject<z.ZodRawShape>
}

export interface IslandCatalog {
	readonly get: (name: string) => IslandCatalogEntry | undefined
	readonly names: () => readonly string[]
	readonly list: () => readonly IslandCatalogEntry[]
}

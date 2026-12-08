import type * as z from 'zod'

import type { TrustedHtmlString } from '~/types'

import type { Logger } from '../logging'

/**
 * 组件希望页面"关联"到的其他东西。
 * 命名空间是固定的：`categories` 的值永远被当作 `Category:` 后面的那一段，
 * `usedFiles` 的值永远被当作 `File:` 后面的那一段，不要自己加前缀。
 */
export interface ComponentAssociations {
	readonly linkedPages?: readonly string[]
	readonly externalLinks?: readonly string[]
	readonly categories?: readonly string[]
	readonly usedFiles?: readonly string[]
}

/** 组件渲染的产出。三个位置都可以缺省。 */
export interface RenderOutput {
	/** 插入标签所在位置，唯一出现在正文里的部分 */
	readonly inPlace?: TrustedHtmlString
	/** 插入 `</head>` 之前，通常放样式 */
	readonly head?: TrustedHtmlString
	/** 插入 `</body>` 之前，通常放脚本 */
	readonly body?: TrustedHtmlString
	/** 只在编辑预览里显示给编辑者的纯文本提示 */
	readonly warning?: string
	readonly associations?: ComponentAssociations
}

export interface RenderContext<Props extends Record<string, unknown>> {
	/** 已经过schema校验的props，可以当作可信数据（类型上也是） */
	readonly props: Props
	readonly contentLanguage: string
	/**
	 * 整批请求共享的截止信号，约在MediaWiki超时前触发。
	 * 组件内部的fetch等异步操作应把它传下去，否则只能等这一批整体超时。
	 */
	readonly signal: AbortSignal
	readonly log: Logger
}

export interface ComponentDefinition<Shape extends z.ZodRawShape = z.ZodRawShape> {
	/** 组件名，即标签的 `use` 参数，必须满足XML Name */
	readonly name: string
	/** 给开发者看的说明，会出现在开发预览的列表里 */
	readonly description?: string
	/** props的schema，同时用于运行时校验与开发预览的表单生成 */
	readonly props: z.ZodObject<Shape>
	readonly render: (
		context: RenderContext<z.output<z.ZodObject<Shape>>>,
	) => RenderOutput | Promise<RenderOutput>
}

/**
 * 已注册的组件。进入注册表后props的具体类型就丢了（注册表要装得下所有组件），
 * 只剩"用schema校验、把结果交给render"这件事。
 * 组件作者仍然通过 `defineComponent` 拿到精确类型的上下文。
 */
export type RegisteredComponent = ComponentDefinition<any>

/** 定义一个组件。仅用于约束类型，没有运行时行为。 */
export function defineComponent<const Shape extends z.ZodRawShape>(
	definition: ComponentDefinition<Shape>,
): ComponentDefinition<Shape> {
	return definition
}

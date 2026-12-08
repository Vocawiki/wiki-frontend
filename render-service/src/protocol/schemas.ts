import * as z from 'zod'

import { MAX_COMPONENT_NAME_BYTES, MAX_COMPONENTS_PER_REQUEST } from './constants'

/**
 * 单个组件请求。
 * `props` 来自 wiki 编辑者，属于不可信输入，之后还要过各组件自己的 schema。
 */
const componentRequestSchema = z.object({
	id: z.string().min(1).max(255),
	use: z.string().min(1).max(MAX_COMPONENT_NAME_BYTES),
	props: z.record(z.string(), z.unknown()).default({}),
})

export type ComponentRequest = z.output<typeof componentRequestSchema>

export const renderRequestSchema = z.object({
	contentLanguage: z.string().min(1).max(64),
	components: z.array(componentRequestSchema).min(1).max(MAX_COMPONENTS_PER_REQUEST),
})

export type RenderRequest = z.output<typeof renderRequestSchema>

/** 失效端点的响应体，字段缺失时按0处理，只用于日志 */
export const invalidateResponseSchema = z.object({
	etags: z.number().nonnegative().optional(),
	prefix: z.string().nullable().optional(),
	all: z.boolean().optional(),
	pages: z.number().nonnegative().optional(),
	queued: z.number().nonnegative().optional(),
	mode: z.string().optional(),
})

export type InvalidateResponse = z.output<typeof invalidateResponseSchema>

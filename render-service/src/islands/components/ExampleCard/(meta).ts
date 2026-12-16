import * as z from 'zod'

import { defineIsland, type InferIslandProps } from '../../define'

/**
 * 示例岛：把渲染、ETag、注水、开发预览这几条链路都走一遍。
 * 实现自己的组件后可以直接删掉这个目录。
 */
const profile = defineIsland({
	description: '示例卡片，用来验证渲染服务与开发预览的链路',
	props: z.object({
		title: z.string().min(1).max(80).describe('标题'),
		body: z.string().max(500).default('').describe('正文'),
		count: z.number().int().min(0).max(999).default(0).describe('计数'),
		highlighted: z.boolean().default(false).describe('是否高亮'),
		tone: z.enum(['info', 'warning']).default('info').describe('色调'),
	}),
})

export default profile
export type Props = InferIslandProps<typeof profile>

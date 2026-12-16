import * as z from 'zod'

import { comparePath } from '@vocawiki/utils/path'
import { contentModelSchema, type ContentModel } from '@vocawiki/wiki/types'

const isoDatetimeToInstant = z.codec(z.iso.datetime(), z.instanceof(Temporal.Instant), {
	decode: (isoString) => Temporal.Instant.from(isoString),
	encode: (instant) => instant.toString(),
})

export interface DeploymentContext {
	summary: string
	commitSha: string
	/** 发布标签，如`v2026.1213.1400`；手动部署时可能没有 */
	releaseTag: string | undefined
	runId: string | undefined
}

export interface Page {
	title: string
	content: string
	hash: string
	contentModel?: ContentModel
}

const deploymentPagesSchemaV3 = z.record(z.string(), z.string()).meta({
	title: '已部署页面',
	description: '已部署页面的标题到其对应内容SHA的映射',
})

const deploymentPagesSchema = z
	.record(
		z.string(),
		z.object({
			hash: z.string().min(1).meta({ title: '文件hash（SHA-1）' }),
			contentModel: contentModelSchema.optional(),
		}),
	)
	.meta({
		title: '已部署页面',
		description: '已部署页面的标题到其详细信息的映射',
	})

const commitShaSchema = z.string().min(1)

const runIdSchema = z
	.string()
	.min(1)
	.optional()
	.meta({ title: 'GitHub Actions Run ID', description: '可选，如果为空则代表手动部署' })

export const deploymentTrashSchema = z
	.codec(
		z.record(z.string(), isoDatetimeToInstant),
		z.map(z.string(), z.instanceof(Temporal.Instant)),
		{
			decode: (record) =>
				new Map(
					Object.entries(record).toSorted((a, b) => {
						const diff = Temporal.Instant.compare(a[1], b[1])
						if (diff !== 0) return diff
						return comparePath(a[0], b[0])
					}),
				),
			encode: (map) => Object.fromEntries(map.entries()),
		},
	)
	.meta({ description: '从chunk名到最后使用时间' })
export type DeploymentTrash = z.infer<typeof deploymentTrashSchema>

const pathSchema = z.string().startsWith('/')
const hashAndSize = {
	hash: z.string().min(1).meta({ title: '文件hash' }),
	size: z.number().int().nonnegative().meta({ title: '文件大小' }),
} as const

const lastUsedSchema = isoDatetimeToInstant.meta({ title: '最后使用时间' })

export const assetsStateSchema = z.object({
	active: z.record(pathSchema.meta({ title: '文件路径' }), z.object(hashAndSize)),
	obsolete: z.record(
		pathSchema.meta({ title: '文件路径' }),
		z.object({
			...hashAndSize,
			lastUsed: lastUsedSchema,
		}),
	),
})
export type AssetsState = z.output<typeof assetsStateSchema>

const referencedFilesSchema = z.codec(z.array(z.string()), z.set(z.string()), {
	decode: (array) => new Set(array),
	encode: (set) => [...set].toSorted(comparePath),
})

export const deploymentStateSchemaV3 = z.object({
	version: z.literal(3),
	lockedBy: z.string().min(1).optional().meta({ title: '占用者', description: '一般是Run ID' }),
	pages: deploymentPagesSchemaV3,
	assets: assetsStateSchema,
	referencedFiles: referencedFilesSchema,
	trash: deploymentTrashSchema,
	commitSha: commitShaSchema,
	runId: runIdSchema,
	deployStartedAt: isoDatetimeToInstant,
	workerDeployFinishedAt: isoDatetimeToInstant,
	deployFinishedAt: isoDatetimeToInstant,
	cleanFinishedAt: isoDatetimeToInstant,
})

export const deploymentStateSchema = z.object({
	version: z.literal(4),
	lockedBy: z.string().min(1).optional().meta({ title: '占用者', description: '一般是Run ID' }),
	pages: deploymentPagesSchema,
	assets: assetsStateSchema,
	referencedFiles: referencedFilesSchema,
	trash: deploymentTrashSchema,
	commitSha: commitShaSchema,
	runId: runIdSchema,
	deployStartedAt: isoDatetimeToInstant,
	workerDeployFinishedAt: isoDatetimeToInstant,
	deployFinishedAt: isoDatetimeToInstant,
	cleanFinishedAt: isoDatetimeToInstant,
})
export type DeploymentState = z.output<typeof deploymentStateSchema>

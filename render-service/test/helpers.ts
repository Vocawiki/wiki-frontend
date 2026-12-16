import * as z from 'zod'

import { createIslandCatalog } from '../src/islands/catalog'
import type {
	IslandCatalog,
	IslandCatalogEntry,
	IslandRenderOptions,
	IslandRenderResult,
	IslandRenderer,
	IslandReport,
} from '../src/islands/types'
import { createLogger } from '../src/logging'
import type { EtagStore } from '../src/store/etag-store'
import type { TrustedHtmlString } from '../src/types'

export const silentLog = createLogger({ level: -999 })

interface EtagRecord {
	readonly componentName: string
	readonly propsHash: string
	readonly etag: string
}

export interface FakeEtagStore extends EtagStore {
	readonly etags: Map<string, EtagRecord>
	readonly versionHistory: (string | null)[]
	readonly clearedComponents: string[]
	/** 置为Error时，写etag会失败 */
	failOnWrite: Error | undefined
	/** 整个store的读写都失败，模拟Redis挂掉 */
	failEverything: Error | undefined
}

function etagKey(componentName: string, propsHash: string): string {
	return `${componentName}:${propsHash}`
}

/** 内存版EtagStore，测试里代替Redis */
export function createFakeEtagStore(initial: { version?: string | null } = {}): FakeEtagStore {
	const etags = new Map<string, EtagRecord>()
	const versionHistory: (string | null)[] = []
	const clearedComponents: string[] = []
	let version: string | null = initial.version ?? null

	const store: FakeEtagStore = {
		etags,
		versionHistory,
		clearedComponents,
		failOnWrite: undefined,
		failEverything: undefined,

		getVersion: () => {
			if (store.failEverything) return Promise.reject(store.failEverything)

			return Promise.resolve(version)
		},

		setVersion: (next) => {
			if (store.failEverything) return Promise.reject(store.failEverything)
			version = next
			versionHistory.push(next)

			return Promise.resolve()
		},

		setEtag: (componentName, propsHash, etag) => {
			if (store.failEverything) return Promise.reject(store.failEverything)
			if (store.failOnWrite) return Promise.reject(store.failOnWrite)
			etags.set(etagKey(componentName, propsHash), { componentName, propsHash, etag })

			return Promise.resolve()
		},

		getEtag: (componentName, propsHash) =>
			Promise.resolve(etags.get(etagKey(componentName, propsHash))?.etag ?? null),

		deleteEtag: (componentName, propsHash) => {
			etags.delete(etagKey(componentName, propsHash))

			return Promise.resolve()
		},

		clearComponentEtags: (componentName) => {
			clearedComponents.push(componentName)
			let deleted = 0

			for (const [key, record] of etags) {
				if (record.componentName !== componentName) continue
				etags.delete(key)
				deleted += 1
			}

			return Promise.resolve(deleted)
		},

		clearAllEtags: () => {
			const deleted = etags.size
			etags.clear()

			return Promise.resolve(deleted)
		},
	}

	return store
}

function asText(value: unknown): string {
	if (typeof value === 'string' || typeof value === 'number') return String(value)

	return ''
}

/** 测试用的props：title必填，count有默认值，用来验证"解析后的props会交给渲染器" */
const testPropsSchema = z.object({
	title: z.string().min(1),
	count: z.number().int().default(0),
})

export function createTestCatalog(
	entries: readonly {
		name: string
		description?: string
		props?: z.ZodObject<z.ZodRawShape>
	}[] = [{ name: 'TestCard' }],
): IslandCatalog {
	return createIslandCatalog(
		entries.map((entry): IslandCatalogEntry => ({
			name: entry.name,
			description: entry.description,
			props: entry.props ?? testPropsSchema,
		})),
	)
}

export function createEmptyReport(): IslandReport {
	return {
		warning: [],
		associations: {
			linkedPages: new Set(),
			externalLinks: new Set(),
			categories: new Set(),
			usedFiles: new Set(),
		},
	}
}

interface FakeIslandRendererState {
	readonly calls: IslandRenderOptions[]
	/** 置为Error时，渲染会失败 */
	failure: Error | undefined
	/** 置为true时，渲染永不结束（用于测超时） */
	hang: boolean
}

export type FakeIslandRenderer = IslandRenderer & FakeIslandRendererState

/**
 * 假的岛渲染器：不碰React，只按调用次数产出可辨识的片段。
 * 片段里带上id与props，便于断言"渲染器收到了什么"。
 */
export function createFakeIslandRenderer(
	build: (options: IslandRenderOptions) => Partial<IslandRenderResult> = () => ({}),
): FakeIslandRenderer {
	const calls: IslandRenderOptions[] = []

	const renderer = ((options: IslandRenderOptions) => {
		calls.push(options)

		if (renderer.hang) {
			return new Promise<IslandRenderResult>(() => {
				// 永不resolve，用来触发截止时间
			})
		}

		if (renderer.failure) return Promise.reject(renderer.failure)

		const overrides = build(options)

		return Promise.resolve<IslandRenderResult>({
			id: options.id,
			head: `<style>/* ${options.id} */</style>` as TrustedHtmlString,
			html: `<p>${asText(options.props.title)}/${asText(options.props.count)}</p>` as TrustedHtmlString,
			bodyEnd: `<script>/* ${options.id} */</script>` as TrustedHtmlString,
			report: createEmptyReport(),
			...overrides,
		})
	}) as FakeIslandRenderer

	return Object.assign(renderer, {
		calls,
		failure: undefined as Error | undefined,
		hang: false,
	})
}

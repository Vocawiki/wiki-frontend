import * as z from 'zod'

import {
	defineComponent,
	type ComponentDefinition,
	type RenderContext,
	type RenderOutput,
} from '../src/component/define'
import { createLogger } from '../src/logging'
import type { EtagStore } from '../src/store/etag-store'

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

/** 默认的props schema：title必填，count有默认值，用于验证解析后的props会进入渲染上下文 */
const testPropsSchema = z.object({
	title: z.string().min(1),
	count: z.number().int().default(0),
})

export type TestProps = z.output<typeof testPropsSchema>

export function createSchemaComponent(
	name: string,
	render: (context: RenderContext<TestProps>) => RenderOutput | Promise<RenderOutput>,
): ComponentDefinition<typeof testPropsSchema.shape> {
	return defineComponent({
		name,
		props: testPropsSchema,
		render,
	})
}

import type { Redis } from 'ioredis'

import type { Logger } from '../logging'
import {
	buildAllEtagPattern,
	buildComponentEtagPattern,
	buildEtagKey,
	buildVersionKey,
} from '../render/etag'

/**
 * etag的持久化。
 *
 * 这里只存"当前这份渲染结果叫什么名字"，不存渲染结果本身：
 * 渲染是纯函数，重渲染比缓存整份HTML更简单，而etag的唯一用途是告诉wiki哪些页面过期了。
 */
export interface EtagStore {
	readonly getVersion: () => Promise<string | null>
	readonly setVersion: (version: string) => Promise<void>
	readonly setEtag: (componentName: string, propsHash: string, etag: string) => Promise<void>
	readonly getEtag: (componentName: string, propsHash: string) => Promise<string | null>
	readonly deleteEtag: (componentName: string, propsHash: string) => Promise<void>
	/** 清除某个组件的全部etag，返回删除的数量 */
	readonly clearComponentEtags: (componentName: string) => Promise<number>
	/** 清除所有组件的全部etag，返回删除的数量 */
	readonly clearAllEtags: () => Promise<number>
}

const SCAN_COUNT = 500
const DELETE_BATCH_SIZE = 200

export interface RedisEtagStoreOptions {
	readonly redis: Pick<Redis, 'get' | 'set' | 'del' | 'scan'>
	readonly keyPrefix: string
	readonly ttlSeconds: number
	readonly log: Logger
}

async function deleteByPattern(
	redis: Pick<Redis, 'del' | 'scan'>,
	pattern: string,
): Promise<number> {
	let cursor = '0'

	const keysToDelete: string[] = []

	do {
		// SCAN的游标必须串行推进，这里无法并行
		// oxlint-disable-next-line no-await-in-loop
		const [nextCursor, keys] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', SCAN_COUNT)
		cursor = nextCursor
		keysToDelete.push(...keys)
	} while (cursor !== '0')

	const batches: string[][] = []
	for (let offset = 0; offset < keysToDelete.length; offset += DELETE_BATCH_SIZE) {
		batches.push(keysToDelete.slice(offset, offset + DELETE_BATCH_SIZE))
	}

	const counts = await Promise.all(batches.map((batch) => redis.del(...batch)))

	return counts.reduce((sum, count) => sum + count, 0)
}

export function createRedisEtagStore(options: RedisEtagStoreOptions): EtagStore {
	const { redis, keyPrefix, ttlSeconds, log } = options
	const versionKey = buildVersionKey(keyPrefix)

	return {
		getVersion: () => redis.get(versionKey),

		setVersion: async (version) => {
			await redis.set(versionKey, version)
		},

		setEtag: async (componentName, propsHash, etag) => {
			await redis.set(buildEtagKey(keyPrefix, componentName, propsHash), etag, 'EX', ttlSeconds)
		},

		getEtag: (componentName, propsHash) =>
			redis.get(buildEtagKey(keyPrefix, componentName, propsHash)),

		deleteEtag: async (componentName, propsHash) => {
			await redis.del(buildEtagKey(keyPrefix, componentName, propsHash))
		},

		clearComponentEtags: async (componentName) => {
			const deleted = await deleteByPattern(
				redis,
				buildComponentEtagPattern(keyPrefix, componentName),
			)
			log.info(`已清除组件“${componentName}”的${deleted}条etag`)

			return deleted
		},

		clearAllEtags: async () => {
			const deleted = await deleteByPattern(redis, buildAllEtagPattern(keyPrefix))
			log.info(`已清除全部${deleted}条etag`)

			return deleted
		},
	}
}

/**
 * Redis不可用时的降级实现：渲染照常进行，只是无法记住etag、无法精确失效。
 * 服务不应该因为缓存层挂掉而整页报错。
 */
export function createNullEtagStore(log: Logger): EtagStore {
	const note = () => {
		log.debug('Redis不可用，etag未记录')

		return Promise.resolve()
	}

	return {
		getVersion: () => {
			void note()

			return Promise.resolve(null)
		},
		setVersion: () => note(),
		setEtag: () => note(),
		getEtag: () => {
			void note()

			return Promise.resolve(null)
		},
		deleteEtag: () => note(),
		clearComponentEtags: () => Promise.resolve(0),
		clearAllEtags: () => Promise.resolve(0),
	}
}

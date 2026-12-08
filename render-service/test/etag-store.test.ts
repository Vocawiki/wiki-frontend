import type { Redis } from 'ioredis'
import { describe, expect, it } from 'vitest'

import { createRedisEtagStore } from '../src/store/etag-store'
import { silentLog } from './helpers'

interface FakeRedis {
	readonly data: Map<string, string>
	readonly expirations: Map<string, number>
	readonly commands: string[]
}

/** 只实现etag store用到的四个命令 */
function createFakeRedis(): FakeRedis & Pick<Redis, 'get' | 'set' | 'del' | 'scan'> {
	const data = new Map<string, string>()
	const expirations = new Map<string, number>()
	const commands: string[] = []

	const redis = {
		data,
		expirations,
		commands,

		get: async (key: string) => data.get(key) ?? null,

		set: async (key: string, value: string, mode?: string, ttl?: number) => {
			commands.push('set')
			data.set(key, value)
			if (mode === 'EX' && typeof ttl === 'number') expirations.set(key, ttl)

			return 'OK'
		},

		del: async (...keys: string[]) => {
			commands.push('del')
			return keys.filter((key) => data.delete(key)).length
		},

		scan: async (_cursor: string, _match: string, pattern: string) => {
			commands.push('scan')
			const keys = [...data.keys()].filter((key) =>
				new RegExp(`^${pattern.replaceAll('*', '.*')}$`, 'u').test(key),
			)

			return ['0', keys] as [string, string[]]
		},
	}

	return redis as unknown as FakeRedis & Pick<Redis, 'get' | 'set' | 'del' | 'scan'>
}

function createStore(redis: FakeRedis) {
	return createRedisEtagStore({
		redis: redis as unknown as Pick<Redis, 'get' | 'set' | 'del' | 'scan'>,
		keyPrefix: 'p',
		ttlSeconds: 100,
		log: silentLog,
	})
}

describe('createRedisEtagStore', () => {
	it('读写etag，key带前缀与组件名', async () => {
		const redis = createFakeRedis()
		const store = createStore(redis)

		await store.setEtag('Card', 'h1', 'Card:sha256:x')

		expect(redis.data.get('p:etag:Card:h1')).toBe('Card:sha256:x')
		expect(await store.getEtag('Card', 'h1')).toBe('Card:sha256:x')
		expect(await store.getEtag('Card', 'h2')).toBeNull()
	})

	it('etag带过期时间，避免key无限累积', async () => {
		const redis = createFakeRedis()
		const store = createStore(redis)

		await store.setEtag('Card', 'h1', 'e')

		expect(redis.expirations.get('p:etag:Card:h1')).toBe(100)
	})

	it('删除单条etag', async () => {
		const redis = createFakeRedis()
		const store = createStore(redis)

		await store.setEtag('Card', 'h1', 'e')
		await store.deleteEtag('Card', 'h1')

		expect(redis.data.size).toBe(0)
	})

	it('清除某个组件的全部etag，不碰其他组件与版本key', async () => {
		const redis = createFakeRedis()
		const store = createStore(redis)

		await store.setEtag('Card', 'h1', 'e')
		await store.setEtag('Card', 'h2', 'e')
		await store.setEtag('Other', 'h1', 'e')
		await store.setVersion('1.0.0')

		const deleted = await store.clearComponentEtags('Card')

		expect(deleted).toBe(2)
		expect([...redis.data.keys()]).toEqual(['p:etag:Other:h1', 'p:version'])
	})

	it('清除全部etag，保留版本key', async () => {
		const redis = createFakeRedis()
		const store = createStore(redis)

		await store.setEtag('Card', 'h1', 'e')
		await store.setEtag('Other', 'h2', 'e')
		await store.setVersion('1.0.0')

		const deleted = await store.clearAllEtags()

		expect(deleted).toBe(2)
		expect([...redis.data.keys()]).toEqual(['p:version'])
	})

	it('版本读写', async () => {
		const redis = createFakeRedis()
		const store = createStore(redis)

		expect(await store.getVersion()).toBeNull()
		await store.setVersion('2.0.0')
		expect(await store.getVersion()).toBe('2.0.0')
	})
})

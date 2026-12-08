import { Redis, type RedisOptions } from 'ioredis'

import type { Logger } from '../logging'

/**
 * 解析 `redis://` / `rediss://` 连接串。
 * ioredis虽然能直接吃连接串，但类型声明里没有这个重载，这里显式解析，顺便做校验。
 */
function parseRedisUrl(url: string): RedisOptions {
	const parsed = new URL(url)

	if (parsed.protocol !== 'redis:' && parsed.protocol !== 'rediss:') {
		throw new TypeError(`Redis地址必须以 redis:// 或 rediss:// 开头，收到“${url}”`)
	}

	const database = parsed.pathname.replace(/^\//u, '')

	return {
		host: parsed.hostname || '127.0.0.1',
		port: parsed.port ? Number(parsed.port) : 6379,
		username: parsed.username ? decodeURIComponent(parsed.username) : undefined,
		password: parsed.password ? decodeURIComponent(parsed.password) : undefined,
		db: database === '' ? 0 : Number(database),
		tls: parsed.protocol === 'rediss:' ? {} : undefined,
	}
}

export interface RedisClientOptions {
	readonly url: string
	readonly log: Logger
}

/** 创建Redis客户端。连接失败只记日志，不抛出——渲染本身不依赖Redis。 */
export function createRedisClient(options: RedisClientOptions): Redis {
	const { url, log } = options

	const redis = new Redis({
		...parseRedisUrl(url),
		lazyConnect: true,
		maxRetriesPerRequest: 2,
		connectionName: 'render-service',
		retryStrategy: (times) => Math.min(times * 200, 2000),
	})

	redis.on('connect', () => log.info(`正在连接Redis：${url}`))
	redis.on('ready', () => log.info('Redis已就绪'))
	redis.on('reconnecting', (delay: number) => log.warn(`Redis断开，${delay}ms后重连`))
	redis.on('error', (error: Error) => log.error(`Redis错误：${error.message}`))

	return redis
}

/**
 * 在限定时间内建立连接。超时或失败时返回 `false`，调用方改用降级实现。
 */
export async function connectRedis(redis: Redis, timeoutMs: number, log: Logger): Promise<boolean> {
	try {
		await Promise.race([
			redis.connect(),
			new Promise((_resolve, reject) => {
				const timer = setTimeout(() => reject(new Error('Redis连接超时')), timeoutMs)
				timer.unref()
			}),
		])

		return true
	} catch (error) {
		log.error('Redis连接失败，将以降级模式运行（etag不会被记录）', error)
		// 停止重连，否则后台会一直刷日志、也让进程无法自然退出
		redis.disconnect()

		return false
	}
}

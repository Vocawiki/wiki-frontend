import process from 'node:process'

import { createApp } from './app'
import { createComponentRegistry } from './component/registry'
import { components } from './components'
import { ConfigError, describeConfig, loadConfig, type Config } from './config'
import { reconcileVersion } from './lifecycle/version-guard'
import { createLogger, logLevelFromName, type Logger } from './logging'
import { RENDER_PATH } from './protocol/constants'
import { createNullEtagStore, createRedisEtagStore, type EtagStore } from './store/etag-store'
import { connectRedis, createRedisClient } from './store/redis'
import { SERVICE_VERSION } from './version'
import { createDisabledInvalidator, createInvalidator, type Invalidator } from './wiki/invalidate'

/** Redis最多等这么久，连不上就降级运行，不能让服务起不来 */
const REDIS_CONNECT_TIMEOUT_MS = 3000

interface Infrastructure {
	readonly etagStore: EtagStore
	readonly invalidator: Invalidator
	readonly redisConnected: boolean
	readonly close: () => Promise<void>
}

async function createInfrastructure(config: Config, log: Logger): Promise<Infrastructure> {
	const redis = createRedisClient({ url: config.redisUrl, log })
	const redisConnected = await connectRedis(redis, REDIS_CONNECT_TIMEOUT_MS, log)

	const etagStore = redisConnected
		? createRedisEtagStore({
				redis,
				keyPrefix: config.redisKeyPrefix,
				ttlSeconds: config.redisEtagTtlSeconds,
				log,
			})
		: createNullEtagStore(log)

	const invalidator = config.wikiInvalidate
		? createInvalidator({
				url: config.wikiInvalidate.url,
				secret: config.wikiInvalidate.secret,
				timeoutMs: config.wikiInvalidate.timeoutMs,
				log,
			})
		: createDisabledInvalidator(log)

	return {
		etagStore,
		invalidator,
		redisConnected,
		close: async () => {
			if (redisConnected) await redis.quit()
		},
	}
}

async function main(): Promise<void> {
	const bootstrapLog = createLogger({ tag: 'bootstrap' })

	let config: Config
	try {
		config = loadConfig()
	} catch (error) {
		if (error instanceof ConfigError) {
			bootstrapLog.error(error.message)
			for (const detail of error.details) bootstrapLog.error(`  ${detail}`)
		} else {
			bootstrapLog.error('读取配置时发生未预期的错误', error)
		}

		process.exitCode = 1
		return
	}

	const log = createLogger({
		level: logLevelFromName(config.logLevel),
		tag: 'render-service',
	})

	log.info(`渲染服务启动中，版本${SERVICE_VERSION}`)
	log.info('配置：', describeConfig(config))

	const registry = createComponentRegistry(components)
	log.info(`已注册${registry.size}个组件：${registry.names().join('、') || '(无)'}`)

	const infrastructure = await createInfrastructure(config, log)

	if (infrastructure.redisConnected) {
		// 版本守卫失败不应该阻止服务启动，记下来即可
		try {
			await reconcileVersion({
				store: infrastructure.etagStore,
				invalidator: infrastructure.invalidator,
				version: SERVICE_VERSION,
				log,
			})
		} catch (error) {
			log.error('版本比对失败，跳过失效通知', error)
		}
	} else {
		log.warn('Redis不可用，跳过版本比对与etag记录；渲染本身不受影响')
	}

	const app = createApp({
		config,
		registry,
		etagStore: infrastructure.etagStore,
		log,
	})

	app.listen({ port: config.port, hostname: config.host }, () => {
		log.info(`正在监听 http://${config.host}:${config.port}`)
		log.info(
			`MediaWiki的 RawHtmlComponentServiceUrl 应填：http://<主机>:${config.port}${RENDER_PATH}`,
		)
	})

	let shuttingDown = false

	async function shutdown(signal: NodeJS.Signals): Promise<void> {
		if (shuttingDown) return
		shuttingDown = true

		log.info(`收到${signal}，开始关闭`)
		try {
			await app.stop()
			await infrastructure.close()
			log.info('已关闭')
		} catch (error) {
			log.error('关闭时发生错误', error)
			process.exitCode = 1
		}
	}

	process.once('SIGTERM', () => void shutdown('SIGTERM'))
	process.once('SIGINT', () => void shutdown('SIGINT'))

	process.on('unhandledRejection', (reason) => {
		log.error('未处理的Promise拒绝', reason)
	})
	process.on('uncaughtException', (error) => {
		log.fatal('未捕获的异常，进程即将退出', error)
		process.exitCode = 1
	})
}

await main()

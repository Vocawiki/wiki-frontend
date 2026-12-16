import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { Readable } from 'node:stream'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { createApp } from './app'
import { ConfigError, describeConfig, loadConfig } from './config'
import { setAssetsOrigin } from './islands/assets'
import { islandCatalog } from './islands/manifest'
import { listIslandComponentNames } from './islands/registry'
import { renderIsland } from './islands/render'
import { findIslandProblems } from './islands/validate'
import { reconcileVersion } from './lifecycle/version-guard'
import { createLogger, logLevelFromName, type Logger } from './logging'
import { createNullEtagStore, createRedisEtagStore } from './store/etag-store'
import { connectRedis, createRedisClient } from './store/redis'
import { SERVICE_VERSION } from './version'
import { createDisabledInvalidator, createInvalidator } from './wiki/invalidate'

/** Redis最多等这么久，连不上就降级运行，不能让服务起不来 */
const REDIS_CONNECT_TIMEOUT_MS = 3000

// dist/rsc/index.js → dist/client/；dev下这个目录不存在（静态资源由Vite服务）
const clientDir = fileURLToPath(new URL('../client/', import.meta.url))

const MIME_TYPES: Record<string, string> = {
	'.js': 'text/javascript;charset=utf-8',
	'.mjs': 'text/javascript;charset=utf-8',
	'.css': 'text/css;charset=utf-8',
	'.json': 'application/json;charset=utf-8',
	'.html': 'text/html;charset=utf-8',
	'.svg': 'image/svg+xml',
	'.png': 'image/png',
	'.jpg': 'image/jpeg',
	'.webp': 'image/webp',
	'.woff2': 'font/woff2',
	'.ico': 'image/x-icon',
	'.map': 'application/json;charset=utf-8',
}

/**
 * 客户端chunk与样式。岛片段里引用的是这些地址，而片段会被插到**别的源**的页面上，
 * 因此必须带 `access-control-allow-origin`（`<script type="module">` 跨源加载需要CORS）。
 */
async function serveClientAsset(request: Request): Promise<Response | undefined> {
	// dev下由Vite自己服务静态资源
	if (!import.meta.env.PROD) return undefined
	if (request.method !== 'GET' && request.method !== 'HEAD') return undefined

	const pathname = decodeURIComponent(new URL(request.url).pathname)
	const filePath = path.normalize(path.join(clientDir, pathname))
	// 目录穿越防护
	if (!filePath.startsWith(clientDir)) return undefined

	try {
		const info = await stat(filePath)
		if (!info.isFile()) return undefined

		return new Response(
			request.method === 'HEAD'
				? null
				: (Readable.toWeb(createReadStream(filePath)) as ReadableStream),
			{
				headers: {
					'content-type': MIME_TYPES[path.extname(filePath)] ?? 'application/octet-stream',
					'content-length': String(info.size),
					'access-control-allow-origin': '*',
					'cache-control': pathname.startsWith('/assets/')
						? 'public,max-age=31536000,immutable'
						: 'public,max-age=3600',
				},
			},
		)
	} catch {
		return undefined
	}
}

interface Application {
	readonly app: ReturnType<typeof createApp>
	readonly close: () => Promise<void>
	readonly port: number
	readonly host: string
	readonly log: Logger
}

async function createApplication(): Promise<Application> {
	const bootstrapLog = createLogger({ tag: 'bootstrap' })

	let config
	try {
		config = loadConfig()
	} catch (error) {
		if (error instanceof ConfigError) {
			bootstrapLog.error(error.message)
			for (const detail of error.details) bootstrapLog.error(`  ${detail}`)
		} else {
			bootstrapLog.error('读取配置时发生未预期的错误', error)
		}

		throw error
	}

	const log = createLogger({ level: logLevelFromName(config.logLevel), tag: 'render-service' })

	log.info(`渲染服务启动中，版本${SERVICE_VERSION}`)
	log.info('配置：', describeConfig(config))

	// dev下片段也要被别的源引用（开发预览、本地wiki），默认给本机的绝对地址
	setAssetsOrigin(
		config.assetsOrigin || (import.meta.env.DEV ? `http://localhost:${config.port}` : undefined),
	)

	// 组件名写错、(meta).ts 与 index.tsx 对不上，都在这儿暴露，而不是等到线上请求
	const problems = findIslandProblems(islandCatalog.names(), listIslandComponentNames())
	if (problems.length > 0) {
		for (const problem of problems) log.error(`组件定义有问题：${problem}`)
		throw new Error('组件定义有问题，详见启动日志')
	}

	log.info(
		`已注册${islandCatalog.list().length}个组件：${islandCatalog.names().join('、') || '(无)'}`,
	)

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

	// 版本守卫只在真正跑服务时做：`vite preview`、dev 下反复重启不该去打扰wiki
	if (redisConnected && isProcessEntry()) {
		try {
			await reconcileVersion({
				store: etagStore,
				invalidator,
				version: SERVICE_VERSION,
				log,
			})
		} catch (error) {
			log.error('版本比对失败，跳过失效通知', error)
		}
	} else if (!redisConnected) {
		log.warn('Redis不可用，跳过版本比对与etag记录；渲染本身不受影响')
	}

	const app = createApp({
		config,
		catalog: islandCatalog,
		renderIsland,
		etagStore,
		log,
		fallback: async (request) =>
			(await serveClientAsset(request)) ??
			new Response('not found', {
				status: 404,
				headers: { 'content-type': 'text/plain;charset=utf-8' },
			}),
	})

	return {
		app,
		log,
		port: config.port,
		host: config.host,
		close: async () => {
			if (redisConnected) await redis.quit()
		},
	}
}

const application = await createApplication()

export const app = application.app

// 插件约定：rsc环境入口的 default 导出是 Request -> Response 处理器，
// dev中间件与 `vite preview` 都吃这个导出。
export default { fetch: (request: Request) => app.fetch(request) }

export { application }

if (isProcessEntry()) {
	application.app.listen({ port: application.port, hostname: application.host }, () => {
		application.log.info(`正在监听 http://${application.host}:${application.port}`)
		application.log.info(
			`MediaWiki的 RawHtmlComponentServiceUrl 应填：http://<主机>:${application.port}/api/v0/render`,
		)
	})

	process.once('SIGTERM', () => void shutdown(application, 'SIGTERM'))
	process.once('SIGINT', () => void shutdown(application, 'SIGINT'))

	process.on('unhandledRejection', (reason) => {
		application.log.error('未处理的Promise拒绝', reason)
	})
	process.on('uncaughtException', (error) => {
		application.log.fatal('未捕获的异常，进程即将退出', error)
		process.exitCode = 1
	})
}

let shuttingDown = false

/** 关停：停HTTP、断开Redis。重复收到信号时忽略 */
async function shutdown(target: Application, signal: NodeJS.Signals): Promise<void> {
	if (shuttingDown) return
	shuttingDown = true

	target.log.info(`收到${signal}，开始关闭`)
	try {
		await target.app.stop()
		await target.close()
		target.log.info('已关闭')
	} catch (error) {
		target.log.error('关闭时发生错误', error)
		process.exitCode = 1
	}
}

/**
 * 只有「本文件就是进程入口」时才listen：
 * - `node dist/rsc/index.js` → argv[1] 指向自己 → 起服务
 * - `vite` / `vite preview` 里被 import → argv[1] 是 vite 的 bin → 不listen（否则端口冲突）
 */
function isProcessEntry(): boolean {
	const [, entry] = process.argv
	if (!entry) return false

	try {
		return pathToFileURL(entry).href === import.meta.url
	} catch {
		return false
	}
}

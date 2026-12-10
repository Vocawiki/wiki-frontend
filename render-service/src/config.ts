import process from 'node:process'

import * as z from 'zod'

import type { LogLevelName } from './logging'

/** 空字符串（例如 .env 里留空的变量）视为未设置 */
const optionalString = z.preprocess(
	(value) => (value === '' ? undefined : value),
	z.string().min(1).optional(),
)

const environmentSchema = z.object({
	PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
	HOST: z.string().min(1).default('0.0.0.0'),
	REDIS_URL: z.string().min(1).default('redis://127.0.0.1:6379'),
	REDIS_KEY_PREFIX: z.string().min(1).default('vocawiki:render-service'),
	REDIS_ETAG_TTL_SECONDS: z.coerce.number().int().min(60).default(2_592_000),
	WIKI_INVALIDATE_URL: optionalString,
	WIKI_INVALIDATE_SECRET: optionalString,
	WIKI_INVALIDATE_TIMEOUT_MS: z.coerce.number().int().min(100).max(60_000).default(5000),
	/**
	 * MediaWiki给整批请求的超时预算是1秒，留出一部分给网络与序列化。
	 * 所有组件共享这个预算，而不是每个组件各1秒。
	 */
	RENDER_BUDGET_MS: z.coerce.number().int().min(50).max(1000).default(800),
	/** 岛片段里资源地址的origin；留空表示与页面同源（由反代提供 `/_assets`） */
	ASSETS_ORIGIN: optionalString,
	LOG_LEVEL: z
		.enum(['silent', 'error', 'warn', 'info', 'debug', 'trace'] satisfies LogLevelName[])
		.default('info'),
})

interface WikiInvalidateConfig {
	readonly url: string
	readonly secret: string
	readonly timeoutMs: number
}

export interface Config {
	readonly port: number
	readonly host: string
	readonly redisUrl: string
	readonly redisKeyPrefix: string
	readonly redisEtagTtlSeconds: number
	/** 未配置时启动不了失效通知，服务仍可运行，只是无法让wiki刷新页面 */
	readonly wikiInvalidate: WikiInvalidateConfig | null
	readonly renderBudgetMs: number
	/** 岛片段里资源地址的origin，空字符串表示同源 */
	readonly assetsOrigin: string
	readonly logLevel: LogLevelName
}

export class ConfigError extends Error {
	override readonly name = 'ConfigError'

	readonly details: readonly string[]

	constructor(message: string, details: readonly string[] = []) {
		super(message)
		this.details = details
	}
}

function formatIssues(error: z.ZodError): string[] {
	return error.issues.map((issue) => {
		const path = issue.path.length > 0 ? issue.path.join('.') : '(根)'

		return `${path}: ${issue.message}`
	})
}

/**
 * 从环境变量读取配置。
 *
 * 所有变量缺失时都有默认值，只有失效端点相关的两个变量需要同时给出——
 * 只给其中一个多半是配置写漏了，直接报错而不是静默降级。
 */
export function loadConfig(environment: NodeJS.ProcessEnv = process.env): Config {
	const parsed = environmentSchema.safeParse(environment)
	if (!parsed.success) {
		throw new ConfigError('环境变量不合法', formatIssues(parsed.error))
	}

	const env = parsed.data

	const hasURL = env.WIKI_INVALIDATE_URL !== undefined
	const hasSecret = env.WIKI_INVALIDATE_SECRET !== undefined
	if (hasURL !== hasSecret) {
		throw new ConfigError('WIKI_INVALIDATE_URL 与 WIKI_INVALIDATE_SECRET 必须同时提供', [
			hasURL ? '缺少 WIKI_INVALIDATE_SECRET' : '缺少 WIKI_INVALIDATE_URL',
		])
	}

	return {
		port: env.PORT,
		host: env.HOST,
		redisUrl: env.REDIS_URL,
		redisKeyPrefix: env.REDIS_KEY_PREFIX,
		redisEtagTtlSeconds: env.REDIS_ETAG_TTL_SECONDS,
		wikiInvalidate:
			env.WIKI_INVALIDATE_URL && env.WIKI_INVALIDATE_SECRET
				? {
						url: env.WIKI_INVALIDATE_URL,
						secret: env.WIKI_INVALIDATE_SECRET,
						timeoutMs: env.WIKI_INVALIDATE_TIMEOUT_MS,
					}
				: null,
		renderBudgetMs: env.RENDER_BUDGET_MS,
		assetsOrigin: env.ASSETS_ORIGIN ?? '',
		logLevel: env.LOG_LEVEL,
	}
}

/** 用于启动日志，密钥只显示长度 */
export function describeConfig(config: Config): Record<string, unknown> {
	return {
		host: config.host,
		port: config.port,
		redisUrl: config.redisUrl,
		redisKeyPrefix: config.redisKeyPrefix,
		redisEtagTtlSeconds: config.redisEtagTtlSeconds,
		renderBudgetMs: config.renderBudgetMs,
		assetsOrigin: config.assetsOrigin || '(同源)',
		logLevel: config.logLevel,
		wikiInvalidate: config.wikiInvalidate
			? { url: config.wikiInvalidate.url, secretLength: config.wikiInvalidate.secret.length }
			: 'disabled',
	}
}

import { describe, expect, it } from 'vitest'

import { ConfigError, describeConfig, loadConfig } from '../src/config'

describe('loadConfig', () => {
	it('全部缺省时给出可用默认值', () => {
		const config = loadConfig({})

		expect(config.port).toBe(3000)
		expect(config.host).toBe('0.0.0.0')
		expect(config.redisUrl).toBe('redis://127.0.0.1:6379')
		expect(config.redisKeyPrefix).toBe('vocawiki:render-service')
		expect(config.renderBudgetMs).toBe(800)
		expect(config.logLevel).toBe('info')
		expect(config.wikiInvalidate).toBeNull()
	})

	it('读取失效端点配置', () => {
		const config = loadConfig({
			WIKI_INVALIDATE_URL: 'https://wiki.example/rest.php/rawhtml-component/v0/invalidate',
			WIKI_INVALIDATE_SECRET: 's3cret',
		})

		expect(config.wikiInvalidate).toEqual({
			url: 'https://wiki.example/rest.php/rawhtml-component/v0/invalidate',
			secret: 's3cret',
			timeoutMs: 5000,
		})
	})

	it('空字符串视为未设置（.env里留空的变量不该炸掉服务）', () => {
		const config = loadConfig({ WIKI_INVALIDATE_URL: '', WIKI_INVALIDATE_SECRET: '' })

		expect(config.wikiInvalidate).toBeNull()
	})

	it('只给URL或只给密钥都报错', () => {
		expect(() => loadConfig({ WIKI_INVALIDATE_URL: 'https://x/y' })).toThrow(ConfigError)
		expect(() => loadConfig({ WIKI_INVALIDATE_SECRET: 'x' })).toThrow(ConfigError)
	})

	it('端口不合法时报错并指出变量名', () => {
		try {
			loadConfig({ PORT: '70000' })
			expect.unreachable('应当抛出')
		} catch (error) {
			expect(error).toBeInstanceOf(ConfigError)
			expect((error as ConfigError).details.join('，')).toContain('PORT')
		}
	})

	it('日志级别不认识时报错', () => {
		expect(() => loadConfig({ LOG_LEVEL: 'verbose' })).toThrow(ConfigError)
	})

	it('数字类变量从环境变量的字符串转换', () => {
		const config = loadConfig({ PORT: '8080', RENDER_BUDGET_MS: '300' })

		expect(config.port).toBe(8080)
		expect(config.renderBudgetMs).toBe(300)
	})
})

describe('describeConfig', () => {
	it('不泄露密钥原文', () => {
		const described = describeConfig(
			loadConfig({
				WIKI_INVALIDATE_URL: 'https://x/y',
				WIKI_INVALIDATE_SECRET: 'very-secret',
			}),
		)

		expect(JSON.stringify(described)).not.toContain('very-secret')
	})
})

import babel from '@rolldown/plugin-babel'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import rsc from '@vitejs/plugin-rsc'
import { defineConfig } from 'vite'

import { lightningCSSOptions } from '@vocawiki/bundler-config/lightningcss'
import { baseOutputOptions, codeSplittingOptions } from '@vocawiki/bundler-config/rolldown'

const IS_PRODUCTION = process.env.NODE_ENV === 'production'

/**
 * 三个环境：
 * - `rsc`：Elysia 服务器 + RSC 序列化（`react-server` 条件）
 * - `ssr`：Flight → HTML 字符串
 * - `client`：浏览器端，按 `__RSC_ISLANDS__` 逐个注水
 *
 * 产物里的资源地址都是站点根相对路径（`/assets/…`）；
 * 片段要被插到**别的源**的页面上，所以由运行时配置 `ASSETS_ORIGIN` 补上origin，
 * 见 `src/islands/assets.ts`。
 */
const PORT = Number(process.env.PORT ?? 3000)

export default defineConfig(({ command }) => ({
	define: {
		// Vite 只为 client 环境替换 `process.env.NODE_ENV`，rsc / ssr 留到运行时；
		// 而 react-server-dom 是运行时读它来选开发版/生产版实现的。
		// 若启动时环境里没有 NODE_ENV，服务端会产出 `:N`/`:D` 这类调试分块，
		// 浏览器里的生产版客户端解析不了，注水直接失败。
		'process.env.NODE_ENV': JSON.stringify(command === 'build' ? 'production' : 'development'),
	},

	plugins: [
		// 不指定 serverHandler：默认就是「rsc 环境 index 入口的 default 导出」，
		// 也就是我们的 Elysia 应用。
		rsc(),
		react(),
		babel({
			presets: [reactCompilerPreset()],
		}),
	],

	css: {
		transformer: 'lightningcss',
		lightningcss: {
			...lightningCSSOptions,
			errorRecovery: !IS_PRODUCTION,
		},
	},

	environments: {
		rsc: {
			build: {
				rolldownOptions: {
					input: {
						index: './src/server.ts',
					},
				},
			},
		},

		ssr: {
			build: {
				rolldownOptions: {
					input: {
						index: './src/framework/entry.ssr.tsx',
					},
				},
			},
		},

		client: {
			build: {
				rolldownOptions: {
					input: {
						index: './src/framework/entry.browser.ts',
					},
					output: {
						...baseOutputOptions,
						codeSplitting: codeSplittingOptions,
						entryFileNames: 'assets/[name]-[hash].js',
						chunkFileNames: IS_PRODUCTION ? 'assets/chunk-[hash].js' : 'assets/[name]-[hash].js',
						sourcemap: true,
					},
				},
			},
		},
	},

	server: {
		// 端口与片段里的资源地址（`base`）保持一致
		port: PORT,
		// 容器、本地wiki都要能访问
		host: '0.0.0.0',
		// dev 下岛片段被插在别的源上（开发预览在 5173，本地 wiki 在 18080），
		// 客户端 chunk 与 HMR 客户端都要能跨源取。
		cors: true,
	},
}))

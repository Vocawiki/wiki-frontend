// oxlint-disable import/extensions -- vite.config.ts需要始终写后缀
import { fileURLToPath } from 'node:url'

import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import rsc from '@vitejs/plugin-rsc'
import { defineConfig } from 'vite'

import { IS_DEVELOPMENT } from '../wiki-contents/lib/config.ts'
import { lightningCSSOptions } from '../wiki-contents/scripts/build/compilers/css-compiler.ts'

/** 转换为Vite惯用的路径写法（正斜杠、以斜杠结尾） */
function toViteDir(url: URL): string {
	return `${fileURLToPath(url).replaceAll('\\', '/')}/`
}

const wikiContentsSrcDir = toViteDir(new URL('../wiki-contents/src', import.meta.url))
const wikiContentsDir = toViteDir(new URL('../wiki-contents', import.meta.url))

export default defineConfig({
	plugins: [
		rsc(),
		react(),
		babel({
			presets: [reactCompilerPreset()],
		}),
		tailwindcss(),
	],
	resolve: {
		// wiki-contents的源代码以其自身tsconfig中的别名相互引用，这里需要同样解析
		alias: [
			{ find: /^~\//u, replacement: wikiContentsSrcDir },
			{ find: /^@\//u, replacement: wikiContentsDir },
		],
	},
	define: {
		// 目前Vite仅用于开发，若用于构建，一定要谨慎对待环境变量！
		'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV || 'unavailable'),
		'process.env.SHOULD_CONVERT_WIKITEXT_TO_HTML': '"true"',
	},
	css: {
		transformer: 'lightningcss',
		lightningcss: {
			...lightningCSSOptions,
			errorRecovery: IS_DEVELOPMENT,
		},
	},

	server: {
		proxy: {
			'/images': {
				target: 'https://voca.wiki',
				changeOrigin: true,
				followRedirects: true,
			},
		},
	},

	// specify entry point for each environment.
	// (currently the plugin assumes `rollupOptions.input.index` for some features.)
	environments: {
		// `rsc` environment loads modules with `react-server` condition.
		// this environment is responsible for:
		// - RSC stream serialization (React VDOM -> RSC stream)
		// - server functions handling
		rsc: {
			build: {
				rolldownOptions: {
					input: {
						index: './src/framework/entry.rsc.tsx',
					},
				},
			},
		},

		// `ssr` environment loads modules without `react-server` condition.
		// this environment is responsible for:
		// - RSC stream deserialization (RSC stream -> React VDOM)
		// - traditional SSR (React VDOM -> HTML string/stream)
		ssr: {
			build: {
				rolldownOptions: {
					input: {
						index: './src/framework/entry.ssr.tsx',
					},
				},
			},
		},

		// client environment is used for hydration and client-side rendering
		// this environment is responsible for:
		// - RSC stream deserialization (RSC stream -> React VDOM)
		// - traditional CSR (React VDOM -> Browser DOM tree mount/hydration)
		// - refetch and re-render RSC
		// - calling server functions
		client: {
			build: {
				rolldownOptions: {
					input: {
						index: './src/framework/entry.browser.tsx',
					},
				},
			},
		},
	},
})

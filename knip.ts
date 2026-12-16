import type { KnipConfig } from 'knip'

// const defaultEntries = [
// 	'{index,cli,main}.{js,cjs,mjs,jsx,ts,cts,mts,tsx}',
// 	'src/{index,cli,main}.{js,cjs,mjs,jsx,ts,cts,mts,tsx}',
// ]

export default {
	tags: ['-lintignore'],
	workspaces: {
		'dev-preview': {
			entry: ['src/framework/entry.{browser,rsc,ssr}.tsx'],
		},
		'render-service': {
			// Vite 的三个环境入口 + 包的对外入口
			entry: [
				'src/framework/entry.{browser.ts,ssr.tsx}',
				// 组件由 import.meta.glob 动态引入，knip 看不出来
				'src/islands/components/**/{index.tsx,props.ts}',
			],
		},
		'wiki-contents': {
			entry: [
				'src/**/\\(meta\\).ts',
				'src/embeddable-html/**/index.{ts,tsx}',
				'src/gadgets/**/index.{ts,js,css}',
				'src/templates/**/index.tsx',
				// TODO: 解析(meta).ts，自动识别entry
				'src/gadgets/(appearance)/heimuToggle/heimu-toggle.css',
				'src/gadgets/(appearance)/heimuToggle/heimu-toggle.js',
				'src/gadgets/(appearance)/heimuToggleDefaultOn/heimu-toggle-defaultOn.js',
				'src/gadgets/(browse)/Navigation_popups/popups.css',
				'src/gadgets/(browse)/Navigation_popups/popups.js',
			],
			ignoreDependencies: ['babel-plugin-react-compiler', 'types-mediawiki'],
		},
	},
} satisfies KnipConfig

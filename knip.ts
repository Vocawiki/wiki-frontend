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
		'wiki-contents': {
			// TODO: 解析(meta).ts，自动识别entry
			entry: [
				'src/**/\\(meta\\).ts',
				'src/embeddable-html/**/index.{ts,tsx}',
				'src/gadgets/**/index.{ts,js,css}',
				'src/templates/**/index.tsx',
			],
		},
	},
} satisfies KnipConfig

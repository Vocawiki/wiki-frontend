import type { KnownRuleMap } from '@vocawiki/oxlint-config'
import baseConfig from '@vocawiki/oxlint-config/react'
import { defineConfig } from 'oxlint'

export default defineConfig({
	...baseConfig,
	// 词库是第三方子模块，不检查
	ignorePatterns: ['packages/sensitive-filter/konsheng-sensitive-lexicon'],
	rules: {
		...baseConfig.rules,
		'import/no-unassigned-import': ['error', { allow: ['**/*.css', '@/lib/server-only'] }],
		'jsx-a11y/anchor-has-content': ['error', { components: ['ExternalLink'] }],
		'jsx-a11y/alt-text': ['error', { img: ['WikiImage', 'WikiImageServerOnly'] }],
		'node/no-process-env': 'off',
		'unicorn/filename-case': [
			'error',
			{
				case: 'kebabCase',
				ignore: ['^heimu-toggle-defaultOn\\.'], // 历史遗留
			},
		],
	} satisfies KnownRuleMap,
	overrides: [
		{
			// 测试里的假实现常常只是为了满足"返回Promise"的接口，没有真正的异步操作
			files: ['render-service/test/**/*.ts'],
			rules: {
				'require-await': 'off',
				'typescript/require-await': 'off',
			},
		},
		{
			files: [
				'*.{js,mjs,cjs,ts,mts,cts,jsx,tsx}',
				'wiki-contents/{lib,scripts,tools}/**/*.{js,mjs,cjs,ts,mts,cts,jsx,tsx}',
				'wiki-contents/src/**/(meta).ts',
			],
			env: {
				browser: true,
				node: true,
			},
		},
		{
			files: ['wiki-contents/src/**/*.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
			env: {
				browser: true,
			},
		},
	],
})

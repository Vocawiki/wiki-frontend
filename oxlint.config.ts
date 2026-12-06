import type { KnownRuleMap } from '@vocawiki/oxlint-config'
import baseConfig from '@vocawiki/oxlint-config/react'
import { defineConfig } from 'oxlint'

export default defineConfig({
	...baseConfig,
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
			files: [
				'*.{js,mjs,cjs,ts,mts,cts,jsx,tsx}',
				'!(src)/**/*.{js,mjs,cjs,ts,mts,cts,jsx,tsx}',
				'src/**/(meta).ts',
			],
			env: {
				browser: true,
				node: true,
			},
		},
		{
			files: ['src/**/*.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
			env: {
				browser: true,
			},
		},
	],
})

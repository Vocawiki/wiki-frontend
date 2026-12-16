import { defineConfig } from 'oxfmt'

import baseConfig from '@vocawiki/oxfmt-config'

export default defineConfig({
	...baseConfig,
	// 词库是第三方子模块，不可格式化
	ignorePatterns: [
		...baseConfig.ignorePatterns,
		'packages/sensitive-filter/konsheng-sensitive-lexicon',
	],
	sortPackageJson: true,
	sortTailwindcss: {
		stylesheet: './wiki-contents/src/theme.css',
		functions: ['cn', 'cva'],
	},
	sortImports: {
		...baseConfig.sortImports,
		customGroups: [
			...baseConfig.sortImports.customGroups,
			{
				groupName: 'directive_like',
				elementNamePattern: ['@/lib/server-only'],
			},
		],
		groups: ['directive_like', { newlinesBetween: true }, ...baseConfig.sortImports.groups],
	},
})

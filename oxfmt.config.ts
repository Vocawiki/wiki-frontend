import baseConfig from '@vocawiki/oxfmt-config'
import { defineConfig } from 'oxfmt'

export default defineConfig({
	...baseConfig,
	sortTailwindcss: {
		stylesheet: './src/theme.css',
		functions: ['cn', 'cva'],
	},
	sortImports: {
		...baseConfig.sortImports,
		customGroups: [
			{
				groupName: 'directive_like',
				elementNamePattern: ['@/lib/server-only'],
			},
		],
		groups: ['directive_like', { newlinesBetween: true }, ...baseConfig.sortImports.groups],
	},
})

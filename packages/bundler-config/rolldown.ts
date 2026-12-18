// oxlint-disable import/extensions -- vite.config.ts必须要后缀
import type { CodeSplittingOptions, InputOptions, OutputOptions } from 'rolldown'

import { JS_BROWSER_TARGETS } from './browser-target.ts'
import { IS_PRODUCTION } from './environment.ts'

export const baseInputOptions: InputOptions = {
	transform: {
		target: Object.entries(JS_BROWSER_TARGETS).map(
			([browser, version]) => `${browser}${version.join('.')}`,
		),
	},
	// 虽然`treeshake: { propertyReadSideEffects: false }`能使代码体积更小，但是一旦出问题将会debug很久，得不偿失
	treeshake: true,
	platform: 'browser',
}

export const baseOutputOptions: OutputOptions = {
	minify: IS_PRODUCTION,
	generatedCode: { preset: 'es2015' },
}

export const codeSplittingOptions: CodeSplittingOptions = {
	minSize: 100_000,
	maxSize: 500_000,
	groups: [
		{
			name: 'react',
			test: /node_modules[/\\]react(?:-dom)?[/\\]/u,
			maxSize: Infinity,
		},
		{
			name: 'lib',
			test: /node_modules[/\\](?!@vocawiki)/u,
			entriesAware: true,
			// https://github.com/rolldown/rolldown/issues/11161
			// entriesAwareMergeThreshold: 100_000,
		},
	],
}

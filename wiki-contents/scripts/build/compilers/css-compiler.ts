import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'

import tailwindcss from '@tailwindcss/postcss'
import { transform } from 'lightningcss'
import postcss, { AtRule, type Root, type Plugin } from 'postcss'

import { lightningCSSOptions } from '@vocawiki/bundler-config/lightningcss'

// oxlint-disable import/extensions
// 由于vite.config.ts也用到了css-compiler.ts，这里不能使用导入别名，也必须带后缀
import { SOURCE_PATH_TAILWIND_THEME } from '../../config.ts'

const postcssInstance = postcss(
	postcssInsertImportTailwindTheme(SOURCE_PATH_TAILWIND_THEME),
	tailwindcss({
		base: 'src',
		optimize: false,
	}) as Plugin,
)

export async function compileCSS(pathOrFileUrl: string): Promise<string> {
	const source = await fs.readFile(
		pathOrFileUrl.startsWith('file://') ? new URL(pathOrFileUrl) : pathOrFileUrl,
		'utf-8',
	)
	const css = (
		await postcssInstance.process(source, {
			from: pathOrFileUrl,
			to: undefined,
		})
	).css

	const result = transform({
		...lightningCSSOptions,
		filename: pathOrFileUrl,
		code: Buffer.from(css),
	})

	for (const warning of result.warnings) {
		console.warn('Lightning CSS warning:', warning)
	}

	return result.code.toString()
}

function postcssInsertImportTailwindTheme(referencePath: string): Plugin {
	return {
		postcssPlugin: 'postcss-ensure-reference-tailwind-theme',
		Once(root: Root) {
			const srcFilePath = root.source?.input.file
			assert(srcFilePath, '插件当前处理的文件未知路径')

			if (path.resolve(srcFilePath) === path.resolve(referencePath)) {
				return
			}

			// 检查是否已存在 @reference 规则
			const hasExistingImport = root.some((node) => {
				return node.type === 'atrule' && node.name === 'reference'
			})
			if (hasExistingImport) return

			const srcFileDir = path.join(srcFilePath, '..')
			const relativeImportPath = path.relative(srcFileDir, referencePath).replaceAll('\\', '/')

			const importRule = new AtRule({
				name: 'reference',
				params: `"${relativeImportPath}"`,
			})

			const firstNode = root.first
			// 如果第一个节点是 @charset，则插入到它之后，否则插入到最前面
			if (firstNode?.type === 'atrule' && firstNode.name === 'charset') {
				firstNode.after(importRule)
			} else {
				root.prepend(importRule)
			}
		},
	}
}

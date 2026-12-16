/**
 * 读取`wiki-contents`的构建产物。
 *
 * 产物位置来自`@vocawiki/wiki-contents/wiki-pages`，
 * 另有两份产物直接以JSON模块的形式从它的`exports`导出。
 *
 * 单独成文件是为了能按需加载：这些`import`要求先构建过，`--help`之类不该受此限制。
 */

import fs from 'node:fs/promises'
import posixPath from 'node:path/posix'

import pMap from 'p-map'

import { ASSETS_ROUTE_PATH } from '@vocawiki/constants'
import { baseDir as assetsBaseDir } from '@vocawiki/wiki-contents/assets'
import nondefaultContentModels from '@vocawiki/wiki-contents/nondefault-content-models.json' with { type: 'json' }
import referencedFilesJson from '@vocawiki/wiki-contents/referenced-files.json' with { type: 'json' }
import {
	getWikiPagesFilePaths,
	baseDir as wikiPagesBaseDir,
} from '@vocawiki/wiki-contents/wiki-pages'

import type { Page } from './types'

const siblingAssetsPathPattern = new RegExp(
	`(?<=['"\`])${RegExp.escape(posixPath.relative(wikiPagesBaseDir, assetsBaseDir))}(?=/)`,
	'gu',
)

async function getPageContentSha1(content: string): Promise<string> {
	const bytes = new TextEncoder().encode(content)
	const hashHex = new Uint8Array(await crypto.subtle.digest('SHA-1', bytes)).toHex()
	return hashHex
}

export async function getBuiltPages(): Promise<Page[]> {
	const paths = await getWikiPagesFilePaths()

	return pMap(paths, async ([title, absolutePath]): Promise<Page> => {
		const contentWithSourceMapComment = await fs.readFile(absolutePath, 'utf-8')
		const content = contentWithSourceMapComment
			.replace(/\n\/\/# sourceMappingURL=.+/u, '')
			// 在 ResourceLoader 模块（构建到 dist/pages，从 /load.php?... 请求）中，
			// 导入位于 Worker（构建到 dist/assets，从 /assets/... 请求）中的模块时，会出现：
			//   import("../assets/xxx.js")
			// 需要将其改写成：
			//   import("/assets/xxx.js")
			.replaceAll(siblingAssetsPathPattern, ASSETS_ROUTE_PATH)
		return {
			title,
			content,
			hash: await getPageContentSha1(content),
			contentModel: nondefaultContentModels[title],
		}
	})
}

/** 构建时记录下来的、通过`[[File:]]`之外的方式用到的文件，原样放进部署状态供追踪 */
export function getReferencedFiles(): Set<string> {
	return new Set(referencedFilesJson)
}

import path from 'node:path'

import { globby, convertPathToPattern } from 'globby'

import { EXTENSION, fileNameToWikiTitle } from '@vocawiki/wiki/file-system'

import { PAGES_DIR } from '../scripts/config'

export const baseDir = path.resolve(import.meta.dirname, '..', PAGES_DIR)

/** 需要部署到wiki的页面 */
export async function getWikiPagesFilePaths(): Promise<
	[wikiTitle: string, absolutePath: string][]
> {
	const fileNames = await globby(`*${convertPathToPattern(EXTENSION)}`, {
		cwd: baseDir,
	})

	// 空列表会让所有页面进入trash，宁可在这里失败
	if (fileNames.length === 0) {
		throw new Error(`没有在${baseDir}找到页面文件，请先构建`)
	}

	return fileNames.map((fileName) => [fileNameToWikiTitle(fileName), path.join(baseDir, fileName)])
}

import path from 'node:path'

import { globby } from 'globby'

import { ASSETS_DIR } from '../scripts/config'

export const baseDir = path.resolve(import.meta.dirname, '..', ASSETS_DIR)

export async function getRelativeFilePaths(): Promise<string[]> {
	const relativePaths = await globby('**', {
		cwd: baseDir,
	})

	// 空列表会让所有文件进入obsolete，宁可在这里失败
	if (relativePaths.length === 0) {
		throw new Error(`没有在${baseDir}找到asset，请先构建`)
	}

	return relativePaths
}

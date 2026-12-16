import path from 'node:path'

import { ASSETS_ROUTE_PATH } from '@vocawiki/constants'
import {
	baseDir as renderServiceAssetsBaseDir,
	getRelativeFilePaths as getRenderServiceRelativeFilePaths,
} from '@vocawiki/render-service/assets'
import {
	baseDir as wikiContentsAssetsBaseDir,
	getRelativeFilePaths as getWikiContentsRelativeFilePaths,
} from '@vocawiki/wiki-contents/assets'

/** 从目标路径（含route path prefix）到本地文件绝对路径的映射 */
export type AssetPaths = Map<string, string>

const assetPaths: AssetPaths = new Map()

async function addAssets(baseDir: string, getRelativePaths: () => Promise<string[]>) {
	const relativePaths = await getRelativePaths()

	for (const relativePath of relativePaths) {
		if (assetPaths.has(relativePath)) {
			throw new Error(`有多个不同的asset源包含${relativePath}`)
		}
		const localAbsolutePath = path.join(baseDir, relativePath)
		assetPaths.set(`${ASSETS_ROUTE_PATH}/${relativePath}`, localAbsolutePath)
	}
}

await Promise.all([
	addAssets(renderServiceAssetsBaseDir, getRenderServiceRelativeFilePaths),
	addAssets(wikiContentsAssetsBaseDir, getWikiContentsRelativeFilePaths),
])

export { assetPaths }

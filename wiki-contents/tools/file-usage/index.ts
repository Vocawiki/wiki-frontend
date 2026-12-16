import { outputJson } from 'fs-extra/esm'

import { comparePath } from '@vocawiki/utils/path'

import { REFERENCED_FILES_PATH } from '../../scripts/config'

const referencedFiles = new Set<string>()

export function referenceFile(normalizedFileName: string): void {
	referencedFiles.add(normalizedFileName)
}

/** 写成JSON数组，供`@vocawiki/deploy`直接import（见本包的`exports`） */
export async function saveReferencedFiles(): Promise<void> {
	// 排序，产物才稳定
	await outputJson(REFERENCED_FILES_PATH, [...referencedFiles].toSorted(comparePath))
}

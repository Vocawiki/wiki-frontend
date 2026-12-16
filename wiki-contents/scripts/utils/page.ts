import { outputFile } from 'fs-extra/esm'

import { wikiTitleToFileName } from '@vocawiki/wiki/file-system'

import { PAGES_DIR } from '../config'

export async function writeBuiltPage(title: string, content: string) {
	const fileName = wikiTitleToFileName(title)
	await outputFile(`${PAGES_DIR}/${fileName}`, content)
}

import { invert } from 'radashi'

const ESCAPE_PREFIX = '_'
const FORBIDDEN_CHARS = '#<>[]{|}'
const ESCAPE_MAPPING: Record<string, string> = {
	'\\': 'b',
	'/': 's',
	':': 'c',
	'*': 'a',
	'?': 'q',
	'"': 'Q',
}
export const EXTENSION = '.txt'

if (FORBIDDEN_CHARS.includes(ESCAPE_PREFIX)) {
	throw new Error('程序设计错误，ESCAPE_PREFIX_CHAR不应在FORBIDDEN_CHARS中出现')
}

const escapePrefixPattern = RegExp.escape(ESCAPE_PREFIX)
const invalidTitleRegex = new RegExp(
	`${escapePrefixPattern}|[${RegExp.escape(FORBIDDEN_CHARS)}]`,
	'gu',
)
const unescapedCharsRegex = new RegExp(
	`[${RegExp.escape(Object.keys(ESCAPE_MAPPING).join(''))}]`,
	'gu',
)

export function wikiTitleToFileName(title: string): string {
	const invalidTitleMatch = invalidTitleRegex.exec(title)
	if (invalidTitleMatch) {
		const [shot] = invalidTitleMatch
		throw new Error(
			shot === '_'
				? `转义不支持标题中含有“_”，请将标题中的“_”换成空格。标题：${title}`
				: `页面标题包含无法使用的字符：${shot}，标题：${title}`,
		)
	}

	const escapedTitle = title.replaceAll(
		unescapedCharsRegex,
		(char) => `${ESCAPE_PREFIX}${ESCAPE_MAPPING[char]}`,
	)
	return `${escapedTitle}${EXTENSION}`
}

const fileNameSliceEnd = -EXTENSION.length
const escapedCharsRegex = new RegExp(`${escapePrefixPattern}(.)`, 'gu')
const unescapeMapping = invert(ESCAPE_MAPPING)

export function fileNameToWikiTitle(fileName: string): string {
	if (!fileName.endsWith(EXTENSION)) {
		throw new Error(`文件名不是以“${EXTENSION}”结尾的：${fileName}`)
	}

	const escapedTitle = fileName.slice(0, fileNameSliceEnd)
	return escapedTitle.replaceAll(escapedCharsRegex, (_, char: string) => {
		const unescaped = unescapeMapping[char]
		if (unescaped === undefined) {
			throw new Error(`文件名包含未知转义序列：${ESCAPE_PREFIX}${char}，标题：${fileName}`)
		}
		return unescaped
	})
}

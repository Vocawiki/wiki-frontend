import assert from 'node:assert/strict'

import { noticeForEditors } from '../utils/notice'
import type { ParsedGadgetMeta } from './types'

export interface GadgetDescriptionPage {
	title: string
	content: string
}

/**
 * `zh`的变体到实际部署语言的映射
 *
 * `zh-cn`、`zh-tw`分别 fallback 到`zh-hans`、`zh-hant`，`zh-hk`则没有可替代的，故只部署后三者。
 * 见[MediaWiki的fallback顺序](https://gerrit.wikimedia.org/r/plugins/gitiles/mediawiki/core/+/HEAD/languages/messages)。
 */
const ZH_VARIANT_TARGETS: Record<string, string> = {
	hans: 'zh-hans',
	cn: 'zh-hans',
	hant: 'zh-hant',
	tw: 'zh-hant',
	hk: 'zh-hk',
}

/**
 * 语言键（及`zh`的变体名）到页面语言代码的映射
 * @example
 * toPageLanguage('en') // 'en'
 * toPageLanguage('zh') // 'zh-hans'，`zh`本身不部署
 * toPageLanguage('zh', 'tw') // 'zh-hant'
 */
function toPageLanguage(key: string, variant?: string): string {
	if (key !== 'zh') {
		return variant === undefined ? key : `${key}-${variant}`
	}

	if (variant === undefined) return 'zh-hans'
	const target = ZH_VARIANT_TARGETS[variant]
	assert(target, `未知的zh变体：${variant}`)
	return target
}

/**
 * 描述页面的标题，即`MediaWiki:Gadget-<gadget名>`
 *
 * MediaWiki 中标题的`_`与空格等价，而{@linkcode writeBuiltPage}不接受`_`，故须替换。
 */
export function getGadgetDescriptionTitle(gadgetName: string): string {
	return `MediaWiki:Gadget-${gadgetName.replaceAll('_', ' ')}`
}

/**
 * 列出 `GadgetMeta['description']` 要写入的页面
 *
 * 只写语言子页面，不写根页面（根页面等同于`zh`，而`zh`会 fallback 到子页面）。
 */
export function getGadgetDescriptionPages({
	dir,
	name,
	description,
}: ParsedGadgetMeta): GadgetDescriptionPage[] {
	if (description === undefined) return []

	const notice = `<!-- ${noticeForEditors(`${dir}/(meta).ts`).join('')} -->`
	const title = getGadgetDescriptionTitle(name)
	const pages: GadgetDescriptionPage[] = []
	const addPage = (language: string, content: string): void => {
		pages.push({ title: `${title}/${language}`, content: `${notice}${content}` })
	}

	if (typeof description === 'string') {
		addPage(toPageLanguage('zh'), description)
	} else {
		for (const [code, value] of Object.entries(description)) {
			if (typeof value === 'string') {
				addPage(toPageLanguage(code), value)
				continue
			}
			for (const [variant, content] of Object.entries(value)) {
				addPage(toPageLanguage(code, variant), content)
			}
		}
	}

	const titles = new Set(pages.map((page) => page.title))
	assert(titles.size === pages.length, `gadget“${name}”的description产生了重复的页面`)

	return pages
}

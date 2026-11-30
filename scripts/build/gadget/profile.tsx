import assert from 'node:assert/strict'

import { writeBuiltPage } from '@/scripts/utils/page'
import { GadgetProfile } from '~/components/gadget-profile'

import { compileComponent } from '../compilers/component-compiler'
import type { BuildContext } from '../stages-and-context'
import { noticeForEditors } from '../utils/notice'
import type { ParsedGadgetMeta } from './types'

export interface GadgetProfilePage {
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

function renderGadgetProfile({
	name,
	description,
	defaultEnabled,
	hasExternalResource,
}: {
	name: string
	description?: string
	defaultEnabled?: boolean
	hasExternalResource?: boolean
}) {
	return compileComponent(
		<GadgetProfile
			name={name}
			defaultEnabled={defaultEnabled}
			hasExternalResource={hasExternalResource}
		>
			{description}
		</GadgetProfile>,
	)
}

/**
 * 描述页面的标题，即`MediaWiki:Gadget-<gadget名>`
 *
 * MediaWiki 中标题的`_`与空格等价，而{@linkcode writeBuiltPage}不接受`_`，故须替换。
 */
function getGadgetProfileTitle(gadgetName: string): string {
	return `MediaWiki:Gadget-${gadgetName.replaceAll('_', ' ')}`
}

/**
 * 列出 `GadgetMeta['description']` 要写入的页面
 *
 * 只写语言子页面，不写根页面（根页面等同于`zh`，而`zh`会 fallback 到子页面）。
 */
export function scheduleGadgetProfilePages(
	{ dir, name, profile, defaultEnabled }: ParsedGadgetMeta,
	ctx: BuildContext,
) {
	if (profile === undefined) return

	const { i18n, hasExternalResource } = profile

	const title = getGadgetProfileTitle(name)
	const notice = `<!-- ${noticeForEditors(`${dir}/(meta).ts`).join('')} -->`
	const contents = new Set<string>()

	const addPage = (language: string, name: string, description?: string): void => {
		ctx.scheduleTask(async () => {
			const rendered = await renderGadgetProfile({
				name,
				description,
				defaultEnabled,
				hasExternalResource,
			})
			const content = `${notice}${rendered}`
			if (contents.has(content)) {
				throw new Error(`gadget“${name}”的profile产生了重复的页面`)
			}
			contents.add(content)
			await writeBuiltPage(`${title}/${language}`, content)
		})
	}

	for (const [code, value] of Object.entries(i18n)) {
		if (Array.isArray(value)) {
			addPage(toPageLanguage(code), value[0], value[1])
			continue
		}
		for (const [variant, [name, description]] of Object.entries(value)) {
			addPage(toPageLanguage(code, variant), name, description)
		}
	}
}

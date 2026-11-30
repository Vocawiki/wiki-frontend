import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	profile: {
		i18n: {
			zh: {
				hans: ['自定义回退摘要', '回退时使用自定义摘要。'],
				hant: ['自定義回退摘要', '回退時使用自定義摘要。'],
			},
		},
	},
	withResourceLoader: true,
	defaultEnabled: true,
	dependencies: ['ext.gadget.libOOUIDialog', 'mediawiki.api', 'ext.gadget.site-lib'],
	availableFor: { rights: ['rollback'] },
	type: 'general',
})

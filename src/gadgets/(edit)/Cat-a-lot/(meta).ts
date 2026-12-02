import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	profile: {
		i18n: {
			zh: {
				hans: ['Cat-a-lot', '批量修改一个分类下的页面'],
				hant: ['Cat-a-lot', '批次修改一個分類下的頁面'],
			},
		},
	},
	withResourceLoader: true,
	defaultEnabled: false,
	dependencies: ['mediawiki.util'],
	type: 'general',
	availableFor: {
		namespaces: [14],
	},
})

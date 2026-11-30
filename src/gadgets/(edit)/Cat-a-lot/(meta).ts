import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	description: {
		zh: {
			hans: 'Cat-a-lot <small>批量修改一个分类下的页面</small>',
			hant: 'Cat-a-lot <small>批次修改一個分類下的頁面</small>',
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

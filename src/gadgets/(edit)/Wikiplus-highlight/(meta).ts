import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	profile: {
		i18n: {
			zh: {
				cn: ['Wikiplus代码高亮', '由[[zhmoe:User:Bhsd|Bhsd]]开发。'],
				tw: ['Wikiplus程式碼高亮', '由[[zhmoe:User:Bhsd|Bhsd]]開發。'],
				hk: ['Wikiplus代碼高亮', '由[[zhmoe:User:Bhsd|Bhsd]]開發。'],
			},
		},
	},
	withResourceLoader: true,
	defaultEnabled: false,
	dependencies: ['ext.gadget.libOOUIDialog', 'mediawiki.util'],
	availableFor: { rights: ['edit'] },
	type: 'general',
})

import type { GadgetMeta } from '@/tools/gadget'

export default {
	description: {
		zh: {
			cn: 'Wikiplus代码高亮<sup>E</sup> <small>由[[zhmoe:User:Bhsd|Bhsd]]开发。</small>',
			tw: 'Wikiplus程式碼高亮<sup>E</sup> <small>由[[zhmoe:User:Bhsd|Bhsd]]開發。</small>',
			hk: 'Wikiplus代碼高亮<sup>E</sup> <small>由[[zhmoe:User:Bhsd|Bhsd]]開發。</small>',
		},
	},
	withResourceLoader: true,
	defaultEnabled: false,
	dependencies: ['ext.gadget.libOOUIDialog', 'mediawiki.util'],
	availableFor: { rights: ['edit'] },
	type: 'general',
} satisfies GadgetMeta

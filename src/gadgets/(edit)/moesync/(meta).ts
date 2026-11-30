import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	profile: {
		i18n: {
			zh: {
				cn: ['同步萌百同名页面', '右上角更多添加同步萌百功能，可能因萌百API限制而不可用'],
				tw: ['同步萌百同名頁面', '右上角更多新增同步萌百功能，可能因萌百API限制而不可用'],
				hk: ['同步萌百同名頁面', '右上角更多添加同步萌百功能，可能因萌百API限制而不可用'],
			},
		},
	},
	withResourceLoader: true,
	defaultEnabled: false,
	dependencies: ['oojs-ui', 'mediawiki.diff.styles', 'oojs-ui-core', 'ext.gadget.site-lib'],
	availableFor: { rights: ['edit'] },
	type: 'general',
})

import type { GadgetMeta } from '@/tools/gadget'

export default {
	description: {
		zh: {
			cn: '同步萌百同名页面 <small>右上角更多添加同步萌百功能，可能因萌百API限制而不可用</small>',
			tw: '同步萌百同名頁面 <small>右上角更多新增同步萌百功能，可能因萌百API限制而不可用</small>',
			hk: '同步萌百同名頁面 <small>右上角更多添加同步萌百功能，可能因萌百API限制而不可用</small>',
		},
	},
	pages: [
		{ type: 'existing', name: 'moesync.js' },
		{ type: 'existing', name: 'moesync.css' },
	],
	withResourceLoader: true,
	defaultEnabled: false,
	dependencies: ['oojs-ui', 'mediawiki.diff.styles', 'oojs-ui-core', 'ext.gadget.site-lib'],
	availableFor: { rights: ['edit'] },
	type: 'general',
} satisfies GadgetMeta

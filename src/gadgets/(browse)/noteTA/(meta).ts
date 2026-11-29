import type { GadgetMeta } from '@/tools/gadget'

export default {
	description: {
		zh: {
			hans: '[[T:NoteTA|NoteTA查看器]]<sup>D</sup> <small>页面使用{{tl|noteTA}}时，查看页面使用的公共转换组和全文转换规则。</small>',
			hant: '[[T:NoteTA|NoteTA檢視器]]<sup>D</sup> <small>頁面使用{{tl|noteTA}}時，檢視頁面使用的公共轉換組和全文轉換規則。</small>',
		},
	},
	pages: [
		{ type: 'existing', name: 'noteTA.css' },
		{ type: 'existing', name: 'noteTA.js' },
	],
	withResourceLoader: true,
	defaultEnabled: true,
	dependencies: [
		'mediawiki.api',
		'ext.gadget.site-lib',
		'jquery.makeCollapsible',
		'mediawiki.Uri',
		'jquery.ui',
	],
	type: 'general',
} satisfies GadgetMeta

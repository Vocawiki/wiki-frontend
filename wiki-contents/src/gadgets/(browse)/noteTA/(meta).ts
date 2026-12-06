import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	profile: {
		i18n: {
			zh: {
				hans: [
					'[[T:NoteTA|NoteTA查看器]]',
					'页面使用{{tl|noteTA}}时，查看页面使用的公共转换组和全文转换规则。',
				],
				hant: [
					'[[T:NoteTA|NoteTA檢視器]]',
					'頁面使用{{tl|noteTA}}時，檢視頁面使用的公共轉換組和全文轉換規則。',
				],
			},
		},
	},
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
})

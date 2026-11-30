import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	profile: {
		i18n: {
			zh: {
				cn: [
					'[[T:MarkAsResolved|快速MAR]]',
					'在公共讨论页段落标题处添加“标记状态”按钮，以快速悬挂MAR模板。',
				],
				tw: [
					'[[T:MarkAsResolved|快速MAR]]',
					'在公共對話頁段落標題處新增「標記狀態」按鈕，以快速懸掛MAR模板。',
				],
				hk: [
					'[[T:MarkAsResolved|快速MAR]]',
					'在公共討論頁段落標題處添加「標記狀態」按鈕，以快速懸掛MAR模板。',
				],
			},
		},
	},
	withResourceLoader: true,
	defaultEnabled: true,
	dependencies: [
		'mediawiki.api',
		'ext.gadget.libOOUIDialog',
		'ext.gadget.site-lib',
		'ext.gadget.libDiscussionUtil',
	],
	type: 'general',
})

import type { GadgetMeta } from '@/tools/gadget'

export default {
	description: {
		zh: {
			cn: '[[T:MarkAsResolved|快速MAR]]<sup>D</sup> <small>在公共讨论页段落标题处添加“标记状态”按钮，以快速悬挂MAR模板。</small>',
			tw: '[[T:MarkAsResolved|快速MAR]]<sup>D</sup> <small>在公共對話頁段落標題處新增「標記狀態」按鈕，以快速懸掛MAR模板。</small>',
			hk: '[[T:MarkAsResolved|快速MAR]]<sup>D</sup> <small>在公共討論頁段落標題處添加「標記狀態」按鈕，以快速懸掛MAR模板。</small>',
		},
	},
	pages: [
		{ type: 'existing', name: 'MarkAsResolved.css' },
		{ type: 'existing', name: 'MarkAsResolved.js' },
	],
	withResourceLoader: true,
	defaultEnabled: true,
	dependencies: [
		'mediawiki.api',
		'ext.gadget.libOOUIDialog',
		'ext.gadget.site-lib',
		'ext.gadget.libDiscussionUtil',
	],
	type: 'general',
} satisfies GadgetMeta

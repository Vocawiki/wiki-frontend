import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	profile: {
		i18n: {
			zh: {
				cn: [
					'黑幕开关',
					'在含有{{tl|黑幕}}、{{tl|彩幕}}的页面右下角添加半隐黑幕按钮，省去{{黑幕|选中黑幕|刮刮乐}}的工夫。',
				],
				tw: [
					'黑幕開關',
					'在含有{{tl|黑幕}}、{{tl|彩幕}}的頁面右下角新增半隱黑幕按鈕，省去{{黑幕|選中黑幕|刮刮樂}}的工夫。',
				],
				hk: [
					'黑幕開關',
					'在含有{{tl|黑幕}}、{{tl|彩幕}}的頁面右下角添加半隱黑幕按鈕，省去{{黑幕|選中黑幕|刮刮樂}}的工夫。',
				],
			},
		},
	},
	pages: [
		{ type: 'source', entry: 'heimu-toggle.js' },
		{ type: 'source', entry: 'heimu-toggle.css' },
	],
	withResourceLoader: true,
	defaultEnabled: false,
	dependencies: ['user.options', 'ext.gadget.libBottomRightCorner', 'ext.gadget.site-lib'],
})

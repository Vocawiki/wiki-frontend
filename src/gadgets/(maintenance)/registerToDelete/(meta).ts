import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	profile: {
		i18n: {
			zh: {
				cn: ['挂删工具', '在页顶“更多”下拉栏中添加挂删按钮。'],
				tw: ['掛刪工具', '在頁頂「更多」下拉欄中新增掛刪按鈕。'],
				hk: ['掛刪工具', '在頁頂「更多」下拉欄中添加掛刪按鈕。'],
			},
		},
	},
	withResourceLoader: true,
	defaultEnabled: true,
	type: 'general',
	dependencies: [
		'ext.gadget.libOOUIDialog',
		'ext.gadget.site-lib',
		'ext.gadget.LocalObjectStorage',
	],
	availableFor: { rights: ['edit'] },
})

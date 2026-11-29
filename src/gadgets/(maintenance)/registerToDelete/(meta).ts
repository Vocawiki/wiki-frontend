import type { GadgetMeta } from '@/tools/gadget'

export default {
	description: {
		zh: {
			cn: '挂删工具<sup>D</sup> <small>在页顶“更多”下拉栏中添加挂删按钮。</small>',
			tw: '掛刪工具<sup>D</sup> <small>在頁頂「更多」下拉欄中新增掛刪按鈕。</small>',
			hk: '掛刪工具<sup>D</sup> <small>在頁頂「更多」下拉欄中添加掛刪按鈕。</small>',
		},
	},
	pages: [{ type: 'existing', name: 'registerToDelete.js' }],
	withResourceLoader: true,
	defaultEnabled: true,
	type: 'general',
	dependencies: [
		'ext.gadget.libOOUIDialog',
		'ext.gadget.site-lib',
		'ext.gadget.LocalObjectStorage',
	],
	availableFor: { rights: ['edit'] },
} satisfies GadgetMeta

import type { GadgetMeta } from '@/tools/gadget'

export default {
	description: {
		zh: {
			cn: '批量删除分类下页面<sup>D</sup> <small>在页顶“更多”下拉栏中添加“批量删除本分类下页面”按钮。</small>',
			tw: '批次刪除分類下頁面<sup>D</sup> <small>在頁頂「更多」下拉欄中新增「批次刪除本分類下頁面」按鈕。</small>',
			hk: '批量刪除分類下頁面<sup>D</sup> <small>在頁頂「更多」下拉欄中添加「批量刪除本分類下頁面」按鈕。</small>',
		},
	},
	pages: [
		{ type: 'existing', name: 'deletion.css' },
		{ type: 'existing', name: 'deletion.js' },
	],
	withResourceLoader: true,
	defaultEnabled: true,
	dependencies: [
		'ext.gadget.site-lib',
		'ext.gadget.libOOUIDialog',
		'mediawiki.util',
		'mediawiki.api',
	],
	availableFor: { rights: ['delete'], namespaces: [14] },
	type: 'general',
} satisfies GadgetMeta

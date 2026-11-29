import type { GadgetMeta } from '@/tools/gadget'

export default {
	description: {
		zh: {
			cn: '[[zhwp:Wikipedia:维基百科工具/导航Popup|Popups导航]] <small>鼠标悬停于链接时弹出悬浮窗，有预览条目及多种维护功能。{{color|#705000|开启后自动关闭“参考文献提示工具”。}}</small>',
			tw: '[[zhwp:Wikipedia:维基百科工具/导航Popup|Popups導航]] <small>滑鼠懸停於連結時彈出懸浮窗，有預覽條目及多種維護功能。{{color|#705000|開啟後自動關閉「參考文獻提示工具」。}}</small>',
			hk: '[[zhwp:Wikipedia:维基百科工具/导航Popup|Popups導航]] <small>鼠標懸停於連結時彈出懸浮窗，有預覽條目及多種維護功能。{{color|#705000|開啓後自動關閉「參考文獻提示工具」。}}</small>',
		},
	},
	pages: [
		{ type: 'existing', name: 'popups.css' },
		{ type: 'existing', name: 'popups.js' },
	],
	withResourceLoader: true,
	defaultEnabled: false,
	dependencies: [
		'ext.gadget.site-lib',
		'mediawiki.util',
		'mediawiki.api',
		'mediawiki.user',
		'user.options',
		'mediawiki.jqueryMsg',
	],
	type: 'general',
} satisfies GadgetMeta

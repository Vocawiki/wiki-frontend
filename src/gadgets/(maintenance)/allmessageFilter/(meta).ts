import type { GadgetMeta } from '@/tools/gadget'

export default {
	description: {
		zh: {
			cn: '搜索系统消息<sup>D</sup> <small>在[[Special:所有消息|所有消息]]页面添加搜索功能。</small>',
			tw: '搜尋系統訊息<sup>D</sup> <small>在[[Special:所有消息|所有訊息]]頁面新增搜尋功能。</small>',
			hk: '搜尋系統消息<sup>D</sup> <small>在[[Special:所有消息|所有消息]]頁面添加搜尋功能。</small>',
		},
	},
	pages: [{ type: 'existing', name: 'allmessageFilter.js' }],
	withResourceLoader: true,
	defaultEnabled: true,
	dependencies: ['ext.gadget.libOOUIDialog'],
	availableFor: { rights: ['editinterface'] },
	type: 'general',
} satisfies GadgetMeta

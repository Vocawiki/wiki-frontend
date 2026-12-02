import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	profile: {
		i18n: {
			zh: {
				cn: ['搜索系统消息', '在[[Special:所有消息|所有消息]]页面添加搜索功能。'],
				tw: ['搜尋系統訊息', '在[[Special:所有消息|所有訊息]]頁面新增搜尋功能。'],
				hk: ['搜尋系統消息', '在[[Special:所有消息|所有消息]]頁面添加搜尋功能。'],
			},
		},
	},
	withResourceLoader: true,
	defaultEnabled: true,
	dependencies: ['ext.gadget.libOOUIDialog'],
	availableFor: { rights: ['editinterface'] },
	type: 'general',
})

import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	profile: {
		i18n: {
			zh: {
				cn: ['自动繁简转换', '自动同步界面消息的繁简转换。'],
				tw: ['自動繁簡轉換', '自動同步介面訊息的繁簡轉換。'],
				hk: ['自動繁簡轉換', '自動同步界面消息的繁簡轉換。'],
			},
		},
	},
	withResourceLoader: true,
	defaultEnabled: true,
	dependencies: ['mediawiki.api', 'oojs-ui'],
	availableFor: { rights: ['editinterface'], namespaces: [8] },
	type: 'general',
})

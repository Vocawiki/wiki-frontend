import type { GadgetMeta } from '@/tools/gadget'

export default {
	description: {
		zh: {
			cn: '自动繁简转换<sup>DE</sup> <small>自动同步界面消息的繁简转换。</small>',
			tw: '自動繁簡轉換<sup>DE</sup> <small>自動同步介面訊息的繁簡轉換。</small>',
			hk: '自動繁簡轉換<sup>DE</sup> <small>自動同步界面消息的繁簡轉換。</small>',
		},
	},
	withResourceLoader: true,
	defaultEnabled: true,
	dependencies: ['mediawiki.api', 'oojs-ui'],
	availableFor: { rights: ['editinterface'], namespaces: [8] },
	type: 'general',
} satisfies GadgetMeta

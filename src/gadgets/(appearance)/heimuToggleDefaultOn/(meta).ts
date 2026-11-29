import type { GadgetMeta } from '@/tools/gadget'

export default {
	description: {
		zh: {
			cn: '「黑幕开关」默认半隐 <small>{{color|#705000|需启用「黑幕开关」。}}</small>',
			tw: '「黑幕開關」預設半隱 <small>{{color|#705000|需啟用「黑幕開關」。}}</small>',
			hk: '「黑幕開關」默認半隱 <small>{{color|#705000|需啓用「黑幕開關」。}}</small>',
		},
	},
	pages: [{ type: 'source', entry: 'heimu-toggle-defaultOn.js' }],
	withResourceLoader: true,
	defaultEnabled: false,
	dependencies: ['ext.gadget.heimuToggle'],
} satisfies GadgetMeta

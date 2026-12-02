import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	profile: {
		i18n: {
			zh: {
				cn: ['「黑幕开关」默认半隐', '{{color|#705000|需启用「黑幕开关」。}}'],
				tw: ['「黑幕開關」預設半隱', '{{color|#705000|需啟用「黑幕開關」。}}'],
				hk: ['「黑幕開關」默認半隱', '{{color|#705000|需啓用「黑幕開關」。}}'],
			},
		},
	},
	pages: [{ type: 'source', entry: 'heimu-toggle-defaultOn.js' }],
	withResourceLoader: true,
	defaultEnabled: false,
	dependencies: ['ext.gadget.heimuToggle'],
})

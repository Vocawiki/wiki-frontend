import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	description: {
		zh: {
			hans: 'DiscussionUtil <small>讨论工具依赖</small>',
			hant: 'DiscussionUtil <small>討論工具依賴</small>',
		},
	},
	withResourceLoader: true,
	defaultEnabled: false,
	hidden: true,
	type: 'general',
})

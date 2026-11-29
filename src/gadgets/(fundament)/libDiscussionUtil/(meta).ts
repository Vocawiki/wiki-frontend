import type { GadgetMeta } from '@/tools/gadget'

export default {
	description: {
		zh: {
			hans: 'DiscussionUtil <small>讨论工具依赖</small>',
			hant: 'DiscussionUtil <small>討論工具依賴</small>',
		},
	},
	pages: [{ type: 'existing', name: 'libDiscussionUtil.js' }],
	withResourceLoader: true,
	defaultEnabled: false,
	hidden: true,
	type: 'general',
} satisfies GadgetMeta

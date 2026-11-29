import type { GadgetMeta } from '@/tools/gadget'

export default {
	description: {
		zh: {
			hans: 'InPageEdit <small>一款快速编辑工具</small>',
			hant: 'InPageEdit <small>一款快速編輯工具</small>',
		},
	},
	pages: [{ type: 'existing', name: 'InPageEdit.js' }],
	withResourceLoader: true,
	defaultEnabled: false,
} satisfies GadgetMeta

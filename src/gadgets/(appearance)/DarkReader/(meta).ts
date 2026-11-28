import type { GadgetMeta } from '@/tools/gadget'

export default {
	withResourceLoader: true,
	defaultEnabled: false,
	type: 'general',
	availableFor: {
		skins: ['vector-2022', 'citizen'],
	},
} satisfies GadgetMeta

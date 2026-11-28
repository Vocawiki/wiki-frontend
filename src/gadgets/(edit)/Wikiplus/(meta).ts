import type { GadgetMeta } from '@/tools/gadget'

export default {
	withResourceLoader: true,
	defaultEnabled: false,
	availableFor: { rights: ['edit'] },
	type: 'general',
} satisfies GadgetMeta

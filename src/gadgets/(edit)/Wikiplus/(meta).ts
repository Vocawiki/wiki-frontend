import type { GadgetMeta } from '@/tools/gadget'

export default {
	description: {
		zh: {
			hans: 'Wikiplus<sup>E</sup> <small>由[[zhmoe:User:妹空酱|妹空酱]]开发的快速编辑工具。</small>',
			hant: 'Wikiplus<sup>E</sup> <small>由[[zhmoe:User:妹空酱|妹空酱]]開發的快速編輯工具。</small>',
		},
	},
	withResourceLoader: true,
	defaultEnabled: false,
	availableFor: { rights: ['edit'] },
	type: 'general',
} satisfies GadgetMeta

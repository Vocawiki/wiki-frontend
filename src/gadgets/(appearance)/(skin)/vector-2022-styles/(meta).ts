import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	description: {
		zh: { hans: 'Vector-2022皮肤 CSS<sup>D</sup>', hant: 'Vector-2022外觀 CSS<sup>D</sup>' },
	},
	pages: [
		{
			type: 'source',
			entry: 'index.css',
			outputName: 'vector-2022.css',
		},
	],
	withResourceLoader: false,
	defaultEnabled: true,
	hidden: true,
	type: 'styles',
	availableFor: {
		skins: ['vector-2022'],
	},
})

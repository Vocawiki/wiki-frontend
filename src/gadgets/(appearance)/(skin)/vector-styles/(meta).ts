import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	description: { zh: { hans: 'Vector皮肤 CSS<sup>D</sup>', hant: 'Vector外觀 CSS<sup>D</sup>' } },
	pages: [
		{
			type: 'source',
			entry: 'index.css',
			outputName: 'vector.css',
		},
	],
	withResourceLoader: false,
	defaultEnabled: true,
	hidden: true,
	type: 'styles',
	availableFor: {
		skins: ['vector'],
	},
})

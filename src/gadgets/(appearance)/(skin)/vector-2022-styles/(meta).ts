import { defineGadget } from '@/tools/gadget'

export default defineGadget({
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

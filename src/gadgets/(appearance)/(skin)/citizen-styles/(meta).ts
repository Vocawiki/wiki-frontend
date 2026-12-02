import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	pages: [
		{
			type: 'source',
			entry: 'index.css',
			outputName: 'citizen.css',
		},
	],
	withResourceLoader: false,
	defaultEnabled: true,
	hidden: true,
	type: 'styles',
	availableFor: {
		skins: ['citizen'],
	},
})

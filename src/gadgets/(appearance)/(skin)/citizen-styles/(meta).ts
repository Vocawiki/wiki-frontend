import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	description: { zh: { hans: 'Citizen皮肤 CSS<sup>D</sup>', hant: 'Citizen外觀 CSS<sup>D</sup>' } },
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

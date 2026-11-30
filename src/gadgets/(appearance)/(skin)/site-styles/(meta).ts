import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	description: { zh: { hans: '全站CSS<sup>D</sup>', hant: '全站CSS<sup>D</sup>' } },
	withResourceLoader: false,
	defaultEnabled: true,
	hidden: true,
	type: 'styles',
})

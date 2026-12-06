import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	withResourceLoader: true,
	defaultEnabled: true,
	dependencies: [
		'oojs-ui',
		'oojs-ui-widgets',
		'oojs-ui.styles.indicators',
		'oojs-ui.styles.icons-alerts',
	],
	hidden: true,
	type: 'general',
})

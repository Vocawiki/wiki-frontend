import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	withResourceLoader: true,
	defaultEnabled: true,
	dependencies: ['ext.gadget.libOOUIDialog', 'user', 'ext.gadget.site-lib', 'mediawiki.api'],
	hidden: true,
	type: 'general',
})

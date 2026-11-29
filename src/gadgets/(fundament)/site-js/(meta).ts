import type { GadgetMeta } from '@/tools/gadget'

export default {
	description: { zh: { hans: '全站JS<sup>D</sup>', hant: '全站JS<sup>D</sup>' } },
	withResourceLoader: true,
	defaultEnabled: true,
	dependencies: ['ext.gadget.libOOUIDialog', 'user', 'ext.gadget.site-lib', 'mediawiki.api'],
	hidden: true,
	type: 'general',
} satisfies GadgetMeta

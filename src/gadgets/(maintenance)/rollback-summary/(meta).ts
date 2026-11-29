import type { GadgetMeta } from '@/tools/gadget'

export default {
	description: {
		zh: {
			hans: '自定义回退摘要<sup>D</sup> <small>回退时使用自定义摘要。</small>',
			hant: '自定義回退摘要<sup>D</sup> <small>回退時使用自定義摘要。</small>',
		},
	},
	pages: [{ type: 'existing', name: 'rollback-summary.js' }],
	withResourceLoader: true,
	defaultEnabled: true,
	dependencies: ['ext.gadget.libOOUIDialog', 'mediawiki.api', 'ext.gadget.site-lib'],
	availableFor: { rights: ['rollback'] },
	type: 'general',
} satisfies GadgetMeta

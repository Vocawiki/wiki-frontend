import type { GadgetMeta } from '@/tools/gadget'

export default {
	description: '新版文件上传界面（试用） <small>遇到问题可于群内提出</small>',
	withResourceLoader: true,
	defaultEnabled: true,
	dependencies: ['ext.gadget.site-lib', 'mediawiki.util'],
	availableFor: { rights: ['upload'], namespaces: [-1] },
	type: 'general',
} satisfies GadgetMeta

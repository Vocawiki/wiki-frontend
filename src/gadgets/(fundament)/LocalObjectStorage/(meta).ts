import type { GadgetMeta } from '@/tools/gadget'

export default {
	description: {
		zh: {
			cn: 'LocalObjectStorage <small>结构化数据保存库。</small>',
			tw: 'LocalObjectStorage <small>結構化資料儲存庫。</small>',
			hk: 'LocalObjectStorage <small>結構化數據保存庫。</small>',
		},
	},
	pages: [{ type: 'existing', name: 'LocalObjectStorage.js' }],
	withResourceLoader: true,
	defaultEnabled: false,
	hidden: true,
	type: 'general',
} satisfies GadgetMeta

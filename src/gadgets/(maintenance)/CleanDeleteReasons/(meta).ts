import type { GadgetMeta } from '@/tools/gadget'

export default {
	description: {
		zh: {
			cn: '清除默认删除理由<sup>D</sup>',
			tw: '清除預設刪除理由<sup>D</sup>',
			hk: '清除默認刪除理由<sup>D</sup>',
		},
	},
	pages: [{ type: 'existing', name: 'CleanDeleteReasons.js' }],
	withResourceLoader: true,
	defaultEnabled: true,
	availableFor: { rights: ['delete'], actions: ['delete'] },
	type: 'general',
} satisfies GadgetMeta

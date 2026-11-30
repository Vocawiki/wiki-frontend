import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	description: {
		zh: {
			cn: '清除默认删除理由<sup>D</sup>',
			tw: '清除預設刪除理由<sup>D</sup>',
			hk: '清除默認刪除理由<sup>D</sup>',
		},
	},
	withResourceLoader: true,
	defaultEnabled: true,
	availableFor: { rights: ['delete'], actions: ['delete'] },
	type: 'general',
})

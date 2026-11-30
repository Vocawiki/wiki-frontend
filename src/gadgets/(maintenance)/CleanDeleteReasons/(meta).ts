import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	profile: {
		i18n: {
			zh: {
				cn: ['清除默认删除理由'],
				tw: ['清除預設刪除理由'],
				hk: ['清除默認刪除理由'],
			},
		},
	},
	withResourceLoader: true,
	defaultEnabled: true,
	availableFor: { rights: ['delete'], actions: ['delete'] },
	type: 'general',
})

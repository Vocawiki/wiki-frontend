import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	profile: {
		i18n: {
			zh: {
				cn: ['显示用户分类', '显示用户命名空间的页底分类条。'],
				tw: ['顯示使用者分類', '顯示使用者命名空間的頁底分類條。'],
				hk: ['顯示用戶分類', '顯示用戶命名空間的頁底分類條。'],
			},
		},
	},
	withResourceLoader: false,
	defaultEnabled: true,
	type: 'styles',
	availableFor: {
		namespaces: [2],
	},
})

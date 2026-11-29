import type { GadgetMeta } from '@/tools/gadget'

export default {
	description: {
		zh: {
			cn: '显示用户分类 <small>显示用户命名空间的页底分类条。</small>',
			tw: '顯示使用者分類 <small>顯示使用者命名空間的頁底分類條。</small>',
			hk: '顯示用戶分類 <small>顯示用戶命名空間的頁底分類條。</small>',
		},
	},
	withResourceLoader: false,
	defaultEnabled: true,
	type: 'styles',
	availableFor: {
		namespaces: [2],
	},
} satisfies GadgetMeta

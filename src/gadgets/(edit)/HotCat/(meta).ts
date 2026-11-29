import type { GadgetMeta } from '@/tools/gadget'

export default {
	description: {
		zh: {
			cn: 'HotCat <small>快速添加、删除或修改分类，且具备分类名称联想功能</small>',
			tw: 'HotCat <small>快速新增、刪除或修改分類，且具備分類名稱聯想功能</small>',
			hk: 'HotCat <small>快速添加、刪除或修改分類，且具備分類名稱聯想功能</small>',
		},
	},
	pages: [{ type: 'existing', name: 'HotCat.js' }],
	withResourceLoader: true,
	defaultEnabled: false,
	availableFor: { rights: ['edit'] },
} satisfies GadgetMeta

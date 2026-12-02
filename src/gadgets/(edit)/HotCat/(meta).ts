import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	profile: {
		i18n: {
			zh: {
				cn: ['HotCat', '快速添加、删除或修改分类，且具备分类名称联想功能'],
				tw: ['HotCat', '快速新增、刪除或修改分類，且具備分類名稱聯想功能'],
				hk: ['HotCat', '快速添加、刪除或修改分類，且具備分類名稱聯想功能'],
			},
		},
	},
	withResourceLoader: true,
	defaultEnabled: false,
	availableFor: { rights: ['edit'] },
})

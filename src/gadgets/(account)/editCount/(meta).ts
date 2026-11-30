import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	profile: {
		i18n: {
			zh: { hans: ['在右上角“贡献”之后显示编辑次数'], hant: ['在右上角「貢獻」之後顯示編輯次數'] },
		},
	},
	withResourceLoader: true,
	defaultEnabled: false,
	availableFor: { skins: ['vector', 'vector-2022'] },
})

import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	profile: {
		i18n: {
			zh: {
				hans: [
					'计算深色',
					'在皮肤切换到深色模式时，使用[https://darkreader.org/ Dark Reader]自动调整页面配色。',
				],
				hant: [
					'計算深色',
					'在外觀切換到深色模式時，使用[https://darkreader.org/ Dark Reader]自動調整頁面配色。',
				],
			},
		},
	},
	withResourceLoader: true,
	defaultEnabled: false,
	type: 'general',
	availableFor: {
		skins: ['vector-2022', 'citizen'],
	},
})

import type { GadgetMeta } from '@/tools/gadget'

export default {
	description: {
		zh: {
			hans: '计算深色 <small>在皮肤切换到深色模式时，使用[https://darkreader.org/ Dark Reader]自动调整页面配色。</small>',
			hant: '計算深色 <small>在外觀切換到深色模式時，使用[https://darkreader.org/ Dark Reader]自動調整頁面配色。</small>',
		},
	},
	withResourceLoader: true,
	defaultEnabled: false,
	type: 'general',
	availableFor: {
		skins: ['vector-2022', 'citizen'],
	},
} satisfies GadgetMeta

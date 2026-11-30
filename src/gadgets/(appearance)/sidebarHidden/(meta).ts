import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	profile: {
		i18n: {
			zh: {
				cn: ['侧边栏开关', '在左侧边栏添加切换隐藏按钮。'],
				tw: ['側邊欄開關', '在左側邊欄新增切換隱藏按鈕。'],
				hk: ['側邊欄開關', '在左側邊欄添加切換隱藏按鈕。'],
			},
		},
	},
	withResourceLoader: true,
	defaultEnabled: true,
	dependencies: ['ext.gadget.LocalObjectStorage'],
	availableFor: { skins: ['vector'] },
	type: 'general',
})

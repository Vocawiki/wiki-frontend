import type { GadgetMeta } from '@/tools/gadget'

export default {
	description: {
		zh: {
			cn: '侧边栏开关<sup>D</sup> <small>在左侧边栏添加切换隐藏按钮。</small>',
			tw: '側邊欄開關<sup>D</sup> <small>在左側邊欄新增切換隱藏按鈕。</small>',
			hk: '側邊欄開關<sup>D</sup> <small>在左側邊欄添加切換隱藏按鈕。</small>',
		},
	},
	pages: [
		{ type: 'existing', name: 'sidebarHidden.css' },
		{ type: 'existing', name: 'sidebarHidden.js' },
	],
	withResourceLoader: true,
	defaultEnabled: true,
	dependencies: ['ext.gadget.LocalObjectStorage'],
	availableFor: { skins: ['vector'] },
	type: 'general',
} satisfies GadgetMeta

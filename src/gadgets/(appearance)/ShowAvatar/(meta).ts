import type { GadgetMeta } from '@/tools/gadget'

export default {
	description: {
		zh: {
			hans: '显示头像<sup>D</sup> <small>在右上个人信息栏显示您的头像</small>',
			hant: '顯示頭像<sup>D</sup> <small>在右上個人資訊欄顯示您的頭像</small>',
		},
	},
	withResourceLoader: true,
	defaultEnabled: true,
	dependencies: ['mediawiki.util', 'mediawiki.user'],
} satisfies GadgetMeta

import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	profile: {
		i18n: {
			zh: {
				hans: ['显示头像', '在右上个人信息栏显示您的头像'],
				hant: ['顯示頭像', '在右上個人資訊欄顯示您的頭像'],
			},
		},
	},
	withResourceLoader: true,
	defaultEnabled: true,
	dependencies: ['mediawiki.util', 'mediawiki.user'],
})

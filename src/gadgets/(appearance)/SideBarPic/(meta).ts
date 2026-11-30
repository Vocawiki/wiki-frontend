import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	profile: {
		i18n: {
			zh: {
				hans: ['侧边栏与背景图片', '{{tl|替换侧边栏底图}}和{{tl|背景图片}}功能，取消勾选可禁用。'],
				hant: ['側邊欄與背景圖片', '{{tl|替換側邊欄底圖}}和{{tl|背景圖片}}功能，取消勾選可禁用。'],
			},
		},
	},
	withResourceLoader: true,
	defaultEnabled: true,
	type: 'general',
})

import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	profile: {
		i18n: {
			zh: {
				hans: ['刷新缓存', '在“更多”中显示一个刷新缓存按钮'],
				hant: ['清除快取', '在「更多」中顯示一個清除快取按鈕'],
			},
		},
	},
	withResourceLoader: true,
	defaultEnabled: true,
	dependencies: ['ext.gadget.site-lib'],
})

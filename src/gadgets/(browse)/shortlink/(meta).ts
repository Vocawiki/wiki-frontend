import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	profile: {
		i18n: {
			zh: {
				cn: ['短链工具', '在左侧工具栏添加短链接复制按钮。'],
				tw: ['短鏈工具', '在左側工具欄新增短連結複製按鈕。'],
				hk: ['短鏈工具', '在左側工具欄添加短連結複製按鈕。'],
			},
		},
	},
	withResourceLoader: true,
	defaultEnabled: false,
	dependencies: ['ext.gadget.site-lib', 'mediawiki.widgets'],
})

import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	profile: {
		i18n: {
			zh: {
				cn: ['用户头像', '在用户链接前显示头像。'],
				tw: ['使用者頭像', '在使用者連結前顯示頭像。'],
				hk: ['用戶頭像', '在用戶連結前顯示頭像。'],
			},
		},
	},
	withResourceLoader: true,
	defaultEnabled: true,
	type: 'general',
})

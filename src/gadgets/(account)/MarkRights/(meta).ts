import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	profile: {
		i18n: {
			zh: {
				cn: ['在编辑记录中标示用户权限'],
				tw: ['在編輯記錄中標示使用者許可權'],
				hk: ['在編輯記錄中標示用戶權限'],
			},
		},
	},
	withResourceLoader: true,
	defaultEnabled: false,
})

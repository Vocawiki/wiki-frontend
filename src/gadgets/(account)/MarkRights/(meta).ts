import type { GadgetMeta } from '@/tools/gadget'

export default {
	description: {
		zh: {
			cn: '在编辑记录中标示用户权限',
			tw: '在編輯記錄中標示使用者許可權',
			hk: '在編輯記錄中標示用戶權限',
		},
	},
	pages: [
		{ type: 'existing', name: 'MarkRights.css' },
		{ type: 'existing', name: 'MarkRights.js' },
	],
	withResourceLoader: true,
	defaultEnabled: false,
} satisfies GadgetMeta

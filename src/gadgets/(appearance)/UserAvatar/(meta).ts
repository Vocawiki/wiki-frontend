import type { GadgetMeta } from '@/tools/gadget'

export default {
	description: {
		zh: {
			cn: '用户头像<sup>D</sup> <small>在用户链接前显示头像。</small>',
			tw: '使用者頭像<sup>D</sup> <small>在使用者連結前顯示頭像。</small>',
			hk: '用戶頭像<sup>D</sup> <small>在用戶連結前顯示頭像。</small>',
		},
	},
	pages: [
		{ type: 'existing', name: 'UserAvatar.js' },
		{ type: 'existing', name: 'UserAvatar.css' },
	],
	withResourceLoader: true,
	defaultEnabled: true,
	type: 'general',
} satisfies GadgetMeta

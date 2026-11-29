import type { GadgetMeta } from '@/tools/gadget'

export default {
	description: {
		zh: {
			cn: '确认退出<sup>D</sup> <small>点击右上角退出按钮时进行额外确认。</small>',
			tw: '確認退出<sup>D</sup> <small>點選右上角退出按鈕時進行額外確認。</small>',
			hk: '確認退出<sup>D</sup> <small>點擊右上角退出按鈕時進行額外確認。</small>',
		},
	},
	pages: [{ type: 'existing', name: 'Logout-confirm.js' }],
	withResourceLoader: true,
	defaultEnabled: true,
	type: 'general',
} satisfies GadgetMeta

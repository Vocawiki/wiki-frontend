import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	profile: {
		i18n: {
			zh: {
				cn: ['确认退出', '点击右上角退出按钮时进行额外确认。'],
				tw: ['確認退出', '點選右上角退出按鈕時進行額外確認。'],
				hk: ['確認退出', '點擊右上角退出按鈕時進行額外確認。'],
			},
		},
	},
	withResourceLoader: true,
	defaultEnabled: true,
	type: 'general',
})

import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	profile: {
		i18n: {
			zh: {
				cn: [
					'<span class="plainlinks">[https://www.ipe.wiki InPageEdit NEXT]</span>',
					'🚀 模块化、可扩展的 MediaWiki 超级增强插件（小编辑、重定向、页面历史）',
				],
				tw: [
					'<span class="plainlinks">[https://www.ipe.wiki InPageEdit NEXT]</span>',
					'🚀 模組化、可擴充套件的 MediaWiki 超級增強外掛（小編輯、重新導向、頁面歷史）',
				],
				hk: [
					'<span class="plainlinks">[https://www.ipe.wiki InPageEdit NEXT]</span>',
					'🚀 模組化、可擴展的 MediaWiki 超級增強插件（小編輯、重新導向、頁面歷史）',
				],
			},
		},
		hasExternalResource: true,
	},
	withResourceLoader: true,
	defaultEnabled: false,
	type: 'general',
})

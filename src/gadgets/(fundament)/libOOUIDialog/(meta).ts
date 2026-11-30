import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	description: {
		zh: {
			cn: 'OOUI弹窗 <small>使用OOUI实现的异步<code>alert</code>、<code>confirm</code>和<code>prompt</code>。</small>',
			tw: 'OOUI彈窗 <small>使用OOUI實現的非同步<code>alert</code>、<code>confirm</code>和<code>prompt</code>。</small>',
			hk: 'OOUI彈窗 <small>使用OOUI實現的異步<code>alert</code>、<code>confirm</code>和<code>prompt</code>。</small>',
		},
	},
	withResourceLoader: true,
	defaultEnabled: true,
	dependencies: [
		'oojs-ui',
		'oojs-ui-widgets',
		'oojs-ui.styles.indicators',
		'oojs-ui.styles.icons-alerts',
	],
	hidden: true,
	type: 'general',
})

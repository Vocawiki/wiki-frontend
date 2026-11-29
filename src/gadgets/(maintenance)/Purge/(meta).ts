import type { GadgetMeta } from '@/tools/gadget'

export default {
	description: {
		zh: {
			hans: '刷新缓存<sup>D</sup> <small>在“更多”中显示一个刷新缓存按钮</small>',
			hant: '清除快取<sup>D</sup> <small>在「更多」中顯示一個清除快取按鈕</small>',
		},
	},
	pages: [{ type: 'existing', name: 'Purge.js' }],
	withResourceLoader: true,
	defaultEnabled: true,
	dependencies: ['ext.gadget.site-lib'],
} satisfies GadgetMeta

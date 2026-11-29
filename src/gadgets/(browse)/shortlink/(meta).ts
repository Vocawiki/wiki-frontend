import type { GadgetMeta } from '@/tools/gadget'

export default {
	description: {
		zh: {
			cn: '短链工具 <small>在左侧工具栏添加短链接复制按钮。</small>',
			tw: '短鏈工具 <small>在左側工具欄新增短連結複製按鈕。</small>',
			hk: '短鏈工具 <small>在左側工具欄添加短連結複製按鈕。</small>',
		},
	},
	pages: [{ type: 'existing', name: 'shortlink.js' }],
	withResourceLoader: true,
	defaultEnabled: false,
	dependencies: ['ext.gadget.site-lib', 'mediawiki.widgets'],
} satisfies GadgetMeta

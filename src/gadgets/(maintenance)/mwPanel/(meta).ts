import type { GadgetMeta } from '@/tools/gadget'

export default {
	description: {
		zh: {
			cn: '扩充侧边栏 <small>在导航栏添加“所有日志”入口，工具栏添加“展开模板”、“前缀页面”、“页面日志”<span class="sysop-show">、“替换文本”、“即将删除的页面”</span>入口。</small>',
			tw: '擴充側邊欄 <small>在導航欄新增「所有日誌」入口，工具欄新增「展開模板」、「字首頁面」、「頁面日誌」<span class="sysop-show">、「替換文字」、「即將刪除的頁面」</span>入口。</small>',
			hk: '擴充側邊欄 <small>在導航欄添加「所有日誌」入口，工具欄添加「展開模板」、「前綴頁面」、「頁面日誌」<span class="sysop-show">、「替換文本」、「即將刪除的頁面」</span>入口。</small>',
		},
	},
	pages: [{ type: 'existing', name: 'mwPanel.js' }],
	withResourceLoader: true,
	defaultEnabled: false,
	dependencies: ['ext.gadget.site-lib'],
	type: 'general',
} satisfies GadgetMeta

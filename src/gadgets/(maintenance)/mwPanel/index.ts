/**
 * 进入代码仓库前的贡献者见 https://voca.wiki/MediaWiki:Gadget-mwPanel.js?action=history
 */

$(() => {
	const wgPageName = mw.config.get('wgRelevantPageName')
	/** 目标元素的选择器 → （新元素的id → 新元素的HTML） */
	const items: Record<string, Record<string, string>> = {
		'#t-info': {
			't-expandtemplates': `<li id="t-expandtemplates" class="mw-list-item"><a href="/Special:展开模板?wpRemoveComments=1&wpInput={{${wgPageName}}}">${wgULS('展开模板', '展開模板')}</a></li>`,
			't-prefixindex': `<li id="t-prefixindex" class="mw-list-item"><a href="/Special:前缀索引?prefix=${wgPageName}">${wgULS('前缀页面', '按詞頭查詢頁面')}</a></li>`,
			't-pagelog': `<li id="t-pagelog" class="mw-list-item"><a href="/Special:日志?page=${wgPageName}">${wgULS('页面日志', '頁面日誌')}</a></li>`,
		},
		'#n-recentchanges': {
			'n-log': `<li id="n-log" class="mw-list-item"><a href="/Special:日志" title="所有日志">${wgULS('所有日志', '所有日誌')}</a></li>`,
		},
		'#n-待修改页面': {
			't-replacetext': `<li id="t-replacetext" class="sysop-show mw-list-item"><a href="/Special:替换文本">${wgULS('替换文本', '取代文字')}</a></li>`,
			// 't-import': `<li id="t-import" class="sysop-show mw-list-item"><a href="/Special:导入页面">${wgULS('导入页面', '匯入頁面')}</a></li>`,
			't-needdelete': `<li id="t-needdelete" class="sysop-show mw-list-item"><a href="/Category:即将删除的页面">${wgULS('删除请求', '刪除請求')}</a></li>`,
		},
	}
	for (const [selector, links] of Object.entries(items)) {
		const $target = $(selector)
		for (const [id, html] of Object.entries(links)) {
			if (!document.getElementById(id)) {
				$target.after(html)
			}
		}
	}
	mw.loader.addStyleTag(
		'#t-expandtemplates, #t-userlog, .ns-2 #t-pagelog, .ns-3 #t-pagelog, .ns--1 #t-pagelog {display:none;}.ns-10 #t-expandtemplates, .ns-2 #t-userlog, .ns-3 #t-userlog {display:list-item!important;}',
	)
	$('#t-log a span:last').text(wgULS('用户日志', '使用者日誌', undefined, undefined, '用戶日誌'))
})

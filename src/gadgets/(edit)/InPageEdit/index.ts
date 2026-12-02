/**
 * 进入代码仓库前的贡献者见 https://voca.wiki/MediaWiki:Gadget-InPageEdit.js?action=history
 */

declare global {
	interface Window {
		Wikiplus?: unknown
	}
}

/** `mw.hook('InPageEdit')`的参数，由InPageEdit注入 */
interface InPageEditContext {
	InPageEdit: {
		quickEdit: (options: { page: string; revision?: number }) => void
	}
	_msg: (key: string) => string
}

mw.loader.load('https://cdn.jsdelivr.net/npm/mediawiki-inpageedit')

mw.hook('InPageEdit').add((ctx: InPageEditContext) => {
	const { InPageEdit, _msg } = ctx
	const wgPageName = mw.config.get('wgRelevantPageName')
	const wgRevisionId = mw.config.get('wgRevisionId')
	const quickEdit = _msg('quick-edit')
	const $link = $('<a>', {
		// oxlint-disable-next-line eslint/no-script-url -- 与原实现一致，用伪协议避免点击跳转
		href: 'javascript:void(0)',
		text: window.Wikiplus === undefined ? quickEdit : `${quickEdit}(IPE)`,
	})
	$link.on('click', () => {
		InPageEdit.quickEdit({
			page: wgPageName,
			revision: wgRevisionId || undefined,
		})
	})
	const $item = $('<li>', {
		id: 'ca-quick-edit',
		class: 'vector-tab-noicon mw-list-item',
	}).append($link)
	$('#ca-edit').after($item)
	$('.mw-history-compareselectedversions button').addClass('cdx-button')
})

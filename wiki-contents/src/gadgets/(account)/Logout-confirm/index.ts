/**
 * 进入代码仓库前的贡献者见 https://voca.wiki/MediaWiki:Gadget-Logout-confirm.js?action=history
 */

$(() => {
	$('#pt-logout > a[href*=logoutToken], .moe-user-dropdown-inner #logout').each((_, element) => {
		const anchor = element as HTMLAnchorElement
		// oxlint-disable-next-line typescript/no-deprecated -- mw.Uri 随 ResourceLoader 提供，且需按 MediaWiki 的规则解析查询串
		const uri = new mw.Uri(anchor.href)
		Reflect.deleteProperty(uri.query, 'logoutToken')
		anchor.href = uri.toString()
	})
	if (mw.config.get('wgCanonicalSpecialPageName') === 'Userlogout') {
		const $context = $('#mw-content-text')
		if ($context.find('#mw-returnto')[0] || !$context.text().includes('If you wish to log out')) {
			return
		}
		const $link = $context.find('a[href*=logoutToken]').clone()
		$link
			.attr('target', '_self')
			.text(wgULS('点此退出', '點此登出'))
			.addClass('mw-ui-button mw-ui-progressive')
			.css('margin-left', '.25em')
		// 原实现给`text`传了简繁两个参数，但`text`只接受一个，故实际只显示简体
		$context.empty().text('如果您想退出Vocawiki账号，请').append($link)
	}
})

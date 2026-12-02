/**
 * 进入代码仓库前的贡献者见 https://voca.wiki/MediaWiki:Gadget-shortlink.js?action=history
 */

interface Shortlink {
	id: string
	href: string
	title: string
	text: string
	wikitext: string
}

type CopyTextLayoutConstructor = new (config: { align?: string; copyText: string }) => {
	$element: JQuery
}

// oxlint-disable-next-line max-lines-per-function
$(() => {
	const config = mw.config.get([
		'wgArticleId',
		'wgCurRevisionId',
		'wgRevisionId',
		'wgDiffOldId',
		'wgDiffNewId',
		'wgServer',
		'wgScriptPath',
	])
	const { wgArticleId, wgCurRevisionId, wgRevisionId, wgServer, wgScriptPath } = config
	// 差异版本的配置项在非差异页面为`null`
	const wgDiffOldId = config.wgDiffOldId ?? -1
	const wgDiffNewId = config.wgDiffNewId ?? -1
	if (wgArticleId <= 0) {
		return
	}

	// 链接信息
	const links: Shortlink[] = [
		{
			id: 'page',
			href: `curid=${wgArticleId}`,
			title: wgULS('本页面的短链接（页面ID）', '本頁面的短網址（頁面ID）'),
			text: wgULS('本页短链', '本頁短網址'),
			wikitext: `[[Special:重定向/page/${wgArticleId}]]`,
		},
		{
			id: 'newrev',
			href: `oldid=${wgCurRevisionId}`,
			title: wgULS('本页面最新版本的短链接（版本ID）', '本頁面最新修訂的短網址（版本ID）'),
			text: wgULS('最新版本', '最新修訂'),
			wikitext: `[[Special:固定链接/${wgCurRevisionId}]]`,
		},
	]
	if (wgRevisionId > 0) {
		if (wgCurRevisionId !== wgRevisionId) {
			links.push(
				{
					id: 'rev',
					href: `oldid=${wgRevisionId}`,
					title: wgULS('本页面当前版本的短链接（版本ID）', '本頁面當前修訂的短網址（版本ID）'),
					text: wgULS('当前版本', '當前修訂'),
					wikitext: `[[Special:固定链接/${wgRevisionId}]]`,
				},
				{
					id: 'currev',
					href: `diff=${wgRevisionId}`,
					title: wgULS(
						'本页面当前版本与前一版本的差异的链接（版本ID）',
						'本頁面當前修訂與前一修訂的短網址（版本ID）',
					),
					text: wgULS('当前版本差异', '當前修訂差異'),
					wikitext: `[[Special:差异/${wgRevisionId}]]`,
				},
				{
					id: 'curdiff',
					href: `diff=${wgCurRevisionId}&oldid=${wgRevisionId}`,
					title: wgULS(
						'与本页面最新版本的差异的短链接（版本ID）',
						'與本頁面最新修訂差異的短網址（版本ID）',
					),
					text: wgULS('与最新版本差异', '與最新修訂差異'),
					wikitext: `[[Special:差异/${wgRevisionId}/${wgCurRevisionId}]]`,
				},
			)
		} else if (wgDiffNewId !== wgCurRevisionId) {
			links.push({
				id: 'currev',
				href: `diff=${wgCurRevisionId}`,
				title: wgULS(
					'本页面最新版本与前一版本的差异的链接（版本ID）',
					'本頁面最新修訂與前一修訂差異的短網址（版本ID）',
				),
				text: wgULS('最新版本差异', '與最新修訂差異'),
				wikitext: `[[Special:差异/${wgCurRevisionId}]]`,
			})
		}
	}
	if (wgDiffNewId > 0 && wgDiffOldId > 0) {
		links.push({
			id: 'diff',
			href: `diff=${wgDiffNewId}&oldid=${wgDiffOldId}`,
			title: wgULS('当前比较的差异的短链接（版本ID）', '當前比較的差異的短網址（版本ID）'),
			text: wgULS('当前比较的差异', '當前比較的差異'),
			wikitext: `[[Special:差异/${wgDiffOldId}/${wgDiffNewId}]]`,
		})
	}

	const portletLink = mw.util.addPortletLink(
		'p-tb',
		// oxlint-disable-next-line eslint/no-script-url -- 与原实现一致，用伪协议避免点击跳转
		'javascript:void(0)',
		wgULS('短链接', '短網址'),
		'ca-shortlink',
		wgULS('复制本页面的短链接', '複製本頁面的短網址'),
	)
	if (!portletLink) {
		return
	}
	portletLink.querySelector('a')!.addEventListener('click', (event) => {
		event.preventDefault()
		const { CopyTextLayout } = (
			mw as unknown as {
				widgets: { CopyTextLayout: CopyTextLayoutConstructor }
			}
		).widgets
		const $element = $('<div>')
		for (const shortlink of links) {
			$element.append(
				$('<div>').css({ 'font-weight': 'bold', margin: '0.6em 0 0.2em' }).text(shortlink.title),
			)
			for (const value of [shortlink.wikitext, `${wgServer}${wgScriptPath}/_?${shortlink.href}`]) {
				$element.append(new CopyTextLayout({ align: 'top', copyText: value }).$element)
			}
		}
		OO.ui.alert($element, { size: 'medium' })
	})
})

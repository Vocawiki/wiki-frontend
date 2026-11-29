/**
 * 进入代码仓库前的贡献者见 https://voca.wiki/MediaWiki:Gadget-noteTA.js?action=history
 */

/*
 * 引自 https://zh.wikipedia.org/wiki/MediaWiki:Gadget-noteTA.js jQuery UI对话框版本
 * User:AnnAngela做了整合与现代化
 */

/** 会被noteTA误当作内容语言变体的语言代码 → 提示文字 */
const VARIANT_LABELS: Record<string, string> = {
	zh: '（不转换）',
	'zh-hans': '（简体）',
	'zh-hant': '（繁体）',
}
const VARIANT_PATH_REGEXP = new RegExp(`^\\/(?:${Object.keys(VARIANT_LABELS).join('|')})`, 'u')

/**
 * 收集本页的转换信息，拼装成用于展示的wikitext
 */
const buildWikitext = (): { wikitext: string; collapse: boolean } => {
	let wikitext = ''
	let collapse = false
	const $dom = $('#mw-content-text .mw-parser-output')
	const actualTitle = mw.config.get('wgPageName').replaceAll('_', ' ')

	// 标题转换
	const $noteTAtitle = $dom.find('.noteTA-title')
	if ($noteTAtitle.length > 0) {
		const $last = $noteTAtitle.last()
		const titleConv = $last.data('noteta-code') as string
		const titleDescValue = $last.data('noteta-desc') as string | undefined
		const titleDesc = titleDescValue ? `（${titleDescValue}）` : ''
		wikitext += `<span style="float: right;">{{edit|${actualTitle}|section=0}}</span>\n`
		wikitext += '; 本文使用[[Help:繁简转换|标题手工转换]]\n'
		wikitext += `* 转换标题为：-{D|${titleConv}}-${titleDesc}\n`
		wikitext += `* 实际标题为：-{R|${actualTitle}}-；当前显示为：-{|${titleConv}}-\n`
	}

	// 公共转换组
	const $noteTAgroups = $dom.find('.noteTA-group > *[data-noteta-group]')
	if ($noteTAgroups.length > 1) {
		collapse = true
	}
	const groupKeys = $noteTAgroups
		.map((_, element) =>
			JSON.stringify([$(element).data('noteta-group-source'), $(element).data('noteta-group')]),
		)
		.toArray()
	for (const json of new Set(groupKeys)) {
		const [source, group] = JSON.parse(json) as [string, string]
		switch (source) {
			case 'template':
				wikitext += `{{CGroup/${group}}}\n`
				break
			case 'module':
				wikitext += `{{#invoke:CGroupViewer|dialog|${group}}}\n`
				break
			case 'none':
				wikitext += `; 本文使用的公共转换组“${group}”尚未创建\n`
				wikitext += `* {{edit|Module:CGroup/${group}|创建公共转换组“${group}”}}\n`
				break
			default:
				wikitext += `; 未知公共转换组“${group}”来源“${source}”\n`
		}
	}

	// 全文手工转换
	const $noteTAlocal = $dom.find('.noteTA-local')
	if ($noteTAlocal.length > 0) {
		collapse = true
		wikitext += `<span style="float: right;">{{edit|${actualTitle}|section=0}}</span>\n`
		wikitext += '; 本文使用[[Help:繁简转换|全文手工转换]]\n'
		const localKeys = $noteTAlocal
			.children('*[data-noteta-code]')
			.map((_, element) =>
				JSON.stringify([$(element).data('noteta-code'), $(element).data('noteta-desc')]),
			)
			.toArray()
		for (const json of new Set(localKeys)) {
			const [localConv, desc] = JSON.parse(json) as [string, string | undefined]
			const localDesc = desc ? `<br>说明：${desc}` : ''
			wikitext += `* -{D|${localConv}}-当前显示为：-{${localConv}}-${localDesc}\n`
		}
	}

	wikitext += '{{noteTA/footer}}\n'
	return { wikitext, collapse }
}

// oxlint-disable-next-line max-lines-per-function
mw.hook('wikipage.content').add(() => {
	const api = new mw.Api()
	const { wgUserVariant, wgUserName } = mw.config.get()

	/** 通过API解析wikitext，失败时最多重试3次 */
	const parseWikitext = async (wikitext: string, retryCount = 0): Promise<string> => {
		try {
			const data = (await api.post({
				action: 'parse',
				title: 'Template:CGroup/____SAND_BOX____',
				text: wikitext,
				prop: 'text',
				variant: wgUserVariant,
			})) as { parse: { text: { '*': string } } }
			return data.parse.text['*']
		} catch (error) {
			if (retryCount < 3) {
				await new Promise((resolve) => setTimeout(resolve, 1000))
				return parseWikitext(wikitext, retryCount + 1)
			}
			throw error
		}
	}

	// 在“查看”旁边插入入口，点击后弹出转换信息对话框
	$(() => {
		if ($('.noteTA').length === 0 || $('#noteTA-vector-menu-tabs')[0]) {
			return
		}
		$('#p-variants').nextAll('.noteTA-menu, [class*="mw-indicator"], [id*="mw-indicator"]').remove()
		let $dialog: JQuery | null = null
		const $noteTAIndicator = $('[id^=mw-indicator-noteTA-]').hide()
		const $noteTAIndicatorImg = $noteTAIndicator.find('img').css('height', '17.5px')

		const $menuContent = $('<div>', { class: 'vector-menu-content' })
		const $menuList = $('<ul>', { class: 'vector-menu-content-list' })
		const $menuItem = $('<li>', { class: 'mw-list-item vector-tab-noicon' })
		const $menuLink = $('<a>', {
			// oxlint-disable-next-line eslint/no-script-url -- 与原实现一致，用伪协议避免点击跳转
			href: 'javascript:void(0)',
		})
		$menuLink.append($noteTAIndicatorImg[0]!)
		$menuItem.append($menuLink)
		$menuList.append($menuItem)
		$menuContent.append($menuList)
		const $menu = $('<div/>', {
			class: 'vector-menu vector-menu-tabs',
			id: 'noteTA-vector-menu-tabs',
			style: 'float: left',
		})
		$menu.append($menuContent).insertAfter('#vector-variants-dropdown')

		const openDialog = async (): Promise<void> => {
			if ($dialog === null) {
				$dialog = $('<div class="noteTA-dialog" />')
				$dialog.html('<div class="mw-ajax-loader" style="margin-top: 48px;" />')
				$dialog.dialog({
					title: wgULS('字词转换', '字詞轉換'),
				})
			} else {
				$dialog.dialog('open')
			}
			const $currentDialog = $dialog
			if ($currentDialog.find('.mw-ajax-loader, .noteTAViewer-error').length === 0) {
				return
			}
			const { wikitext, collapse } = buildWikitext()
			try {
				const result = await parseWikitext(wikitext)
				$currentDialog.html(result)
				if (collapse) {
					$currentDialog.find('.mw-collapsible').makeCollapsible()
					$currentDialog.find('.mw-collapsible-toggle').on('click.mw-collapse', (_, element) => {
						const $collapsibleContent = $(element)
							.parent('.mw-collapsible')
							.find('.mw-collapsible-content')
						void $collapsibleContent.promise().then(() => {
							$currentDialog.dialog('option', 'position', 'center')
						})
					})
				}
				$currentDialog.dialog('option', 'width', Math.round($(window).width()! * 0.8))
				$currentDialog.css('max-height', `${Math.round($(window).height()! * 0.8)}px`)
				$currentDialog.dialog('option', 'position', 'center')
			} catch {
				$currentDialog.html(
					`<span class="noteTAViewer-error">${wgULS('网络错误', '網路錯誤', undefined, undefined, '網絡錯誤')}，${wgULS('请稍后再试', '請稍後再試')}</span>`,
				)
			}
		}

		$menu.on('click', () => {
			void openDialog()
		})
	})

	// 内容语言变体为纯 zh / zh-hans / zh-hant 时提示切换
	$(() => {
		$('#ca-varlang-1, #ca-varlang-2').remove()
		const wgUserId = mw.config.get('wgUserId')
		if (typeof wgUserId !== 'number' || wgUserId <= 0) {
			return
		}
		const variantLabel = VARIANT_LABELS[wgUserVariant ?? '']
		if (
			mw.config.get('wgAction') !== 'view' ||
			localStorage.getItem('AnnTools-noteTA-alert') === 'true' ||
			document.getElementById('noteTA-lang') ||
			/^\/zh-[a-z]+\//u.test(location.pathname) ||
			variantLabel === undefined
		) {
			return
		}
		// oxlint-disable-next-line typescript/no-deprecated -- mw.Uri 随 ResourceLoader 提供，且需与 MediaWiki 的查询串解析保持一致
		const url = new mw.Uri()
		if (Reflect.has(url.query, 'variant') || Reflect.has(url.query, 'uselang')) {
			return
		}
		if (url.path.startsWith('/index.php')) {
			return
		}
		$('body').append(
			`<div id="noteTA-lang"><p>检测到您当前使用的<b>内容</b>语言变体 ${wgUserVariant}${variantLabel}会导致繁简转换无法正常工作，我们建议您切换到以下三种<b>内容</b>语言变体之一：</p><p><span class="noteTA-lang-changer mw-ui-button" data-lang="zh-cn">zh-cn（中国大陆）</span> <span class="noteTA-lang-changer mw-ui-button" data-lang="zh-hk">zh-hk（中国香港）</span> <span class="noteTA-lang-changer mw-ui-button" data-lang="zh-tw">zh-tw（台湾地区）</span> | <span id="noteTA-lang-explainer" class="mw-ui-button">了解更多</span> <span id="noteTA-lang-disable" class="mw-ui-button mw-ui-destructive">不再提示</span></div>`,
		)
		const $container = $('#noteTA-lang')

		const changeVariant = async (event: JQuery.ClickEvent): Promise<void> => {
			const target = event.target as HTMLElement
			const text = target.textContent
			const lang = target.dataset.lang
			$container.html(`<p>正在切换至 ${text} ……</p>`)
			try {
				const result = (await api.postWithToken('csrf', {
					action: 'options',
					assertuser: wgUserName!,
					optionname: 'variant',
					optionvalue: lang,
				})) as { options?: string }
				if (result.options === 'success') {
					$container.html('<p>切换成功，正在刷新页面！</p>')
					location.pathname = location.pathname.replace(VARIANT_PATH_REGEXP, '')
				} else {
					// oxlint-disable-next-line typescript/only-throw-error -- 与原实现一致，把接口返回原样抛出以便在控制台查看
					throw result
				}
			} catch (error) {
				console.info('noteTA-lang-changer:', error)
				$container.html(
					`<p class="mw-parser-output">发生错误，无法切换，请手动访问<b>【<a href="/Special:Preferences#mw-prefsection-personal-i18n" target="_blank" class="external text">设置页面 - 语言</a> - 内容语言变种】处</b>修改您的内容语言变种为 ${text}</p>`,
				)
			}
		}

		$('.noteTA-lang-changer')
			.on('click', (event) => {
				void changeVariant(event)
			})
			.filter(`[data-lang="${wgUserVariant}"]`)
			.addClass('mw-ui-progressive')
		$('#noteTA-lang-explainer')
			.on('click', () => {
				// open(mw.config.get("wgServer") + mw.config.get("wgScriptPath") +,"_blank");
			})
			.hide()
		$('#noteTA-lang-disable').on('click', () => {
			$('#noteTA-lang').remove()
			localStorage.setItem('AnnTools-noteTA-alert', 'true')
		})
	})
})

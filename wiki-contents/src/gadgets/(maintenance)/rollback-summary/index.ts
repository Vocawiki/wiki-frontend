/**
 * 进入代码仓库前的贡献者见 https://voca.wiki/MediaWiki:Gadget-rollback-summary.js?action=history
 */

/**
 * 为回退链接绑定自定义摘要的交互
 *
 * 原实现通过改写`onmouseover`等行内事件属性来屏蔽MediaWiki自带的提示，
 * 这里改为置空，效果相同。
 */
const loop = (element: HTMLElement): void => {
	const $self = $(element)
	if ($self.data('href')) {
		return
	}
	$self
		.data('href', $self.attr('href')!)
		.removeAttr('href') // 取消拖动链接回退
		.attr('title', `${element.title}（启用自定义摘要）`)
		.css('cursor', 'pointer')
		.append('<sup>+</sup>')
		.find('sup')
		.on('click', (event) => {
			event.stopPropagation()
		})
	if ($('.ns-special')[0] && $self.text().includes('10')) {
		$self
			.parent()
			.text(wgULS('[超过10次的编辑]', '[超過10次的編輯]'))
			.attr('title', '超过10次的编辑请使用撤销功能，以便检查差异（自定义摘要小工具）')
	}
	// oxlint-disable-next-line unicorn/prefer-add-event-listener -- 需清掉行内属性上的处理器，`addEventListener`无法移除属性处理器
	element.onmouseover = null
	// oxlint-disable-next-line unicorn/prefer-add-event-listener -- 同上
	element.onmouseout = null
	// oxlint-disable-next-line unicorn/prefer-add-event-listener -- 同上
	element.onmousedown = null
}

const exit = (): void => {
	const $rbcount = $('#rbcount')
	let count = 3
	setInterval(() => {
		if (--count === 0) {
			window.location.reload()
		}
		$rbcount.text(count > 0 ? count : '0')
	}, 1000)
}

// oxlint-disable-next-line max-lines-per-function
$(() => {
	const wgUserGroups = mw.config.get('wgUserGroups') ?? []
	if (!wgUserGroups.includes('sysop')) {
		return
	}
	mw.config.set({
		wgRollbacking: false,
		wgRollbackTool: 'inited',
	})
	const possibleError: Record<string, string> = {
		alreadyrolled: wgULS('已被回退', '已被還原'),
		onlyauthor: wgULS(
			'该页面只有一位编辑者参与编辑，无法回退',
			'該頁面只有一位編輯者參與編輯，無法還原',
		),
		missingparams: wgULS(
			'必须要有参数"title"或参数"pageid"之一',
			'必須存在參數"title"或參數"pageid"之一',
		),
		notitle: wgULS('参数"title"必须被设置', '參數"title"必須被設置'),
		notoken: wgULS('参数"token"必须被设置', '參數"token"必須被設置'),
		nouser: wgULS('参数"user"必须被设置', '參數"user"必須被設置'),
	}

	$('.mw-rollback-link a').each((_, element) => {
		loop(element)
	})

	const api = new mw.Api()
	const onClick = async (event: JQuery.ClickEvent): Promise<void> => {
		const target = event.target as HTMLElement
		if (
			!$(target).is('.mw-rollback-link a') ||
			$(target).closest('.jquery-confirmable-button-no')[0]
		) {
			return
		}
		const $self = $(target)
		const $parent = $self.parent()
		if (!$self.data('href')) {
			loop(target)
		}
		if (!$parent.find($self)[0]) {
			return
		}
		if (mw.config.get('wgRollbacking')) {
			return
		}
		const rollbackSummary = await oouiDialog.prompt(
			`<ul><li>${wgULS('回退操作的编辑摘要', '還原操作的編輯摘要')}：<code>xxx // Rollback</code></li><li>${wgULS('空白则使用默认回退摘要', '留空則使用默認的還原摘要')}，${wgULS('取消则不进行回退', '取消則不進行還原')}</li></ul><hr>${wgULS('请输入回退摘要', '請輸入還原摘要')}：`,
			{
				title: '回退小工具',
				size: 'medium',
				required: false,
			},
		)
		if (rollbackSummary === null) {
			return
		}
		// oxlint-disable-next-line typescript/no-deprecated -- mw.Uri 随 ResourceLoader 提供，API 与 URL 不同（如 query 的合并与转义）
		const uri = new mw.Uri($self.data('href') as string)
		const query = uri.query as Record<string, string | undefined>
		$self.replaceWith(
			`<span id="rbing"><img src="https://voca.wiki/images/d/d1/Windows_10_loading.gif" style="height: 1em; margin-top: -.25em;">${wgULS('正在回退中', '正在還原')}……</span>`,
		)
		const $rbing = $('#rbing')
		$('.mw-rollback-link a').not($rbing).css({
			color: '#aaa',
			'text-decoration': 'none',
		})
		mw.config.set('wgRollbacking', true)
		const summary = rollbackSummary ? `${rollbackSummary} // Rollback` : '// Rollback'
		if (!uri.query.from) {
			uri.query.summary = summary
			window.open(uri.toString(), '_self')
			return
		}
		try {
			await api.post({
				action: 'rollback',
				assertuser: mw.config.get('wgUserName')!,
				title: query.title,
				user: query.from,
				summary,
				token: query.token,
				format: 'json',
			})
			$rbing
				.css('color', 'green')
				.html(
					`成功！${wgULS('将在', '將在')}<span id="rbcount">3</span>秒${wgULS('内刷新', '內重新整理')}`,
				)
		} catch (error) {
			const errorText =
				error instanceof Error
					? `${error} ${error.stack!.split('\n')[1]!.trim()}`
					: $.isPlainObject(error)
						? JSON.stringify(error)
						: typeof error === 'string' && Reflect.has(possibleError, error)
							? possibleError[error]!
							: String(error)
			$rbing
				.css('color', 'red')
				.html(
					`${wgULS('错误', '錯誤')}：${errorText}。${wgULS('将在', '將在')}<span id="rbcount">3</span>${wgULS('秒内刷新', '秒內重新整理')}`,
				)
		} finally {
			exit()
		}
	}
	$(document.body).on('click', (event) => {
		void onClick(event)
	})

	new Image().src = 'https://voca.wiki/images/d/d1/Windows_10_loading.gif'
	const changesList = document.querySelector('.mw-changeslist')
	if (changesList) {
		const observer = new MutationObserver((mutations) => {
			for (const mutation of mutations) {
				for (const node of mutation.addedNodes) {
					if (node.nodeType !== Node.ELEMENT_NODE) {
						continue
					}
					$(node)
						.find('.mw-rollback-link a:not([data-href])')
						.addBack('.mw-rollback-link a:not([data-href])')
						.each((_, element) => {
							loop(element)
						})
				}
			}
		})
		observer.observe(changesList, { childList: true })
	}
})

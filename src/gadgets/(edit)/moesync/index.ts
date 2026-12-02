/**
 * 进入代码仓库前的贡献者见 https://voca.wiki/MediaWiki:Gadget-moesync.js?action=history
 */

/**
 * -------------------------------------------------------------------------
 * 开发者：User:实验性：无用论废人 OOUI实现：User:屠麟傲血
 * -------------------------------------------------------------------------
 */

/** `mw.Api`的响应体，结构随请求而变 */
type RawApiResponse = Record<string, unknown>

interface ZHMoePage {
	missing?: boolean
	revisions?: { content: string }[]
}

interface ZHMoeQueryResult {
	query: { pages: ZHMoePage[] }
}

interface CompareResult {
	compare: { '*': string }
}

/** 报错时关闭提交按钮 */
const disableSubmit = (): void => {
	$('#moe-background .oo-ui-processDialog-actions-primary').remove()
	$('#moe-background input').attr('disabled', 'disabled')
	$('.oo-ui-fieldLayout').css('color', '#72777d')
}

// oxlint-disable-next-line max-lines-per-function
$(() => {
	if (mw.config.get('wgAction') !== 'edit' && !mw.config.get('wgIsArticle')) {
		return
	}

	const api = new mw.Api()
	// 点名批评 mediawiki.ForeignApi 不能直接用！
	const zhmoeApi = new mw.ForeignApi('https://mzh.moegirl.org.cn/api.php', { anonymous: true })
	const networkError = wgULS('网络连接出错', '網路連接出錯', undefined, undefined, '網絡連接出錯')
	let moeData = ''

	const edit = (summary: string, watchlist: string, minoredit: boolean): void => {
		const params: Record<string, string | number | boolean> = {
			action: 'edit',
			format: 'json',
			title: mw.config.get('wgPageName'),
			text: moeData,
			summary,
			tags: 'Automation tool|moesync',
			watchlist,
			bot: (mw.config.get('wgUserGroups') ?? []).includes('flood'),
		}
		if (minoredit) {
			params.minor = true
		} else {
			params.notminor = true
		}
		api.postWithToken('csrf', params).done(() => {
			mw.notify(wgULS('即将刷新……', '即將刷新……'), {
				title: '提交完成',
				type: 'success',
				tag: 'moesync',
			})
			$('#moe-background').hide(200)
			setTimeout(() => location.reload(), 730)
		})
	}

	const compareWithEmptyText = (): void => {
		void api
			.post({
				action: 'compare',
				format: 'json',
				fromslots: 'main',
				'fromtext-main': '',
				toslots: 'main',
				'totext-main': moeData,
				prop: 'diff',
			})
			.then(
				(response: RawApiResponse) => {
					const result = response as unknown as CompareResult
					$('#moesync-diff').append(result.compare['*'])
					mw.notify(`${wgULS('请求', '請求')}完成`, { type: 'success' })
				},
				() => {
					disableSubmit()
					mw.notify(networkError, { type: 'error' })
				},
			)
	}

	const compare = (): void => {
		void api
			.post({
				action: 'compare',
				format: 'json',
				fromtitle: mw.config.get('wgPageName'),
				toslots: 'main',
				'totext-main': moeData,
				prop: 'diff',
			})
			.then(
				(response: RawApiResponse) => {
					const result = response as unknown as CompareResult
					if (result.compare['*']) {
						$('#moesync-diff').append(result.compare['*'])
						mw.notify(`${wgULS('请求', '請求')}完成`, { type: 'success' })
					} else {
						disableSubmit()
						mw.notify(`萌百${wgULS('与本站内容一致', '與本站內容一致')}`, { type: 'warn' })
					}
				},
				(error: unknown) => {
					if (error === 'missingtitle') {
						compareWithEmptyText()
					} else {
						disableSubmit()
						mw.notify(networkError, { type: 'error' })
					}
				},
			)
	}

	/** 请求萌百上同名页面的内容 */
	const request = (): void => {
		void zhmoeApi
			.get({
				action: 'query',
				format: 'json',
				formatversion: 2,
				titles: mw.config.get('wgPageName'),
				prop: 'revisions',
				rvprop: 'content',
			})
			.then(
				(response: RawApiResponse) => {
					const result = response as unknown as ZHMoeQueryResult
					const page = result.query.pages[0]!
					if (page.missing) {
						disableSubmit()
						mw.notify(`萌百${wgULS('无对应页面', '無對應頁面')}`, { type: 'warn' })
						return
					}
					moeData = page.revisions![0]!.content
					compare()
				},
				(error: unknown) => {
					disableSubmit()
					mw.notify(networkError, { type: 'error' })
					console.error('网络/API错误:', error)
				},
			)
	}

	class SyncDialog extends OO.ui.ProcessDialog {
		static override static = {
			...super.static,
			name: 'moesync',
			title: `同步萌百同名${wgULS('页面', '頁面')}`,
			actions: [
				{
					action: 'cancel',
					label: '取消',
					flags: ['safe', 'close', 'destructive'],
				},
				{
					action: 'submit',
					label: `提交${wgULS('编辑', '編輯')}`,
					flags: ['primary', 'progressive'],
				},
			],
		}

		declare panelLayout: OO.ui.PanelLayout
		declare summaryBox: OO.ui.TextInputWidget
		declare watchlistBox: OO.ui.CheckboxInputWidget
		declare minorBox: OO.ui.CheckboxInputWidget
		declare content: OO.ui.BookletLayout

		override initialize(): this {
			super.initialize()
			this.panelLayout = new OO.ui.PanelLayout({
				scrollable: false,
				expanded: false,
				padded: true,
			})
			this.summaryBox = new OO.ui.TextInputWidget({
				value: '来源于萌娘百科，依CC BY-NC-SA 4.0导入，原贡献者请参见来源页面历史',
			})
			const summaryField = new OO.ui.FieldLayout(this.summaryBox, {
				label: wgULS('编辑摘要', '編輯摘要'),
				align: 'top',
				id: 'diff-summary',
			})
			this.watchlistBox = new OO.ui.CheckboxInputWidget({
				selected: false,
			})
			const watchlistField = new OO.ui.FieldLayout(this.watchlistBox, {
				label: wgULS('监视本页', '監視此頁面'),
				align: 'inline',
				id: 'watchlist',
			})
			this.minorBox = new OO.ui.CheckboxInputWidget({
				selected: false,
			})
			const minorField = new OO.ui.FieldLayout(this.minorBox, {
				label: wgULS('这是一次小编辑', '這是次要編輯'),
				align: 'inline',
				id: 'minor',
			})
			// 按钮合成
			this.panelLayout.$element.append(
				summaryField.$element,
				minorField.$element,
				watchlistField.$element,
			)
			// `padded`与`expanded`并非BookletLayout支持的选项，原实现即如此传入，故保留
			this.content = new OO.ui.BookletLayout({
				padded: true,
				expanded: false,
				id: 'moe-diff-div',
			} as unknown as OO.ui.BookletLayout.ConfigOptions)
			this.content.$element.append(
				`<table class="diff moe-diff"><colgroup><col class="diff-marker"><col class="diff-content"><col class="diff-marker"><col class="diff-content"></colgroup><tbody id="moesync-diff"><tr><td colspan="2" class="diff-lineno" id="mw-diff-left-l1">${wgULS('本站（编辑前内容）：', '本站（編輯前內容）：')}</td><td colspan="2" class="diff-lineno">萌百${wgULS('（编辑后内容）：', '（編輯後內容）：')}</td></tr> </tbody></table>`,
			)
			this.$body.append(this.content.$element, this.panelLayout.$element)
			return this
		}

		override getActionProcess(action?: string): OO.ui.Process {
			const trcount = $('tbody#moesync-diff > tr').eq(1).length
			if (action === 'cancel') {
				return new OO.ui.Process(() => {
					this.close({ action })
				}, this)
			}
			if (trcount === 0 && action === 'submit') {
				return new OO.ui.Process(() => {
					mw.notify(wgULS('API未加载完成，请您坐和放宽', 'API未加載完成，請您坐和放寬'), {
						type: 'error',
						title: wgULS('本站提醒您', '本站提醒您'),
						tag: 'unloaded',
					})
				}, this)
			}
			if (action === 'submit' && trcount === 1) {
				return new OO.ui.Process(() => {
					const summary = this.summaryBox.getValue()
					const watchlist = this.watchlistBox.isSelected() ? 'watch' : 'nochange'
					const minoredit = this.minorBox.isSelected()
					edit(summary, watchlist, minoredit)
				}, this)
			}
			// Fallback to parent handler
			return super.getActionProcess(action)
		}

		// oxlint-disable-next-line eslint/class-methods-use-this -- 覆写基类方法，必须为实例方法
		override getBodyHeight(): number {
			return Math.round($(window).height()! * 0.9)
		}
	}

	const openDialog = (): void => {
		mw.notify(wgULS('请求中...', '請求中...'))
		// remove old window manager, which causes API error.
		$('#moe-background').remove()
		const diffWindow = new SyncDialog({
			id: 'moe-background',
			size: 'larger',
		})
		// Create and append a window manager, which opens and closes the window.
		const windowManager = new OO.ui.WindowManager()
		$('body').append(windowManager.$element)
		windowManager.addWindows([diffWindow])
		windowManager.openWindow(diffWindow)
		setTimeout(() => request(), 200)
	}

	const portletLink = mw.util.addPortletLink(
		'p-cactions',
		// oxlint-disable-next-line eslint/no-script-url -- 与原实现一致，用伪协议避免点击跳转
		'javascript:void(0)',
		'同步萌百',
		'ca-sync',
		`同步萌百同名${wgULS('页面', '頁面')}`,
	)
	if (portletLink) {
		$(portletLink).on('click', openDialog)
	}
})

/**
 * 进入代码仓库前的贡献者见 https://voca.wiki/MediaWiki:Gadget-registerToDelete.js?action=history
 */

// oxlint-disable typescript/only-throw-error -- 与原实现一致，直接抛出`mw.Api`的错误码字符串

/** 挂删理由下拉框的选项 */
type ReasonOption = { data: string; label: string } | { optgroup: string }

interface FFDWindowConfig extends OO.ui.ProcessDialog.ConfigOptions {
	data: { storage: LocalObjectStorage<boolean> }
}

/** 把任意抛出物序列化为可读文本，供报错弹窗展示 */
const parseError = (errorLike: unknown, space = 4): string =>
	JSON.stringify(
		errorLike,
		(_, value: unknown) => {
			if (!(value instanceof Error)) return value
			const stack = value.stack
				? value.stack
						.split('\n')
						.map((line) => line.trim())
						.filter((line) => line.length > 0)
				: []
			const ownKeys = Object.keys(value).filter((key) => !Reflect.has(Error.prototype, key))
			if (ownKeys.length > 0) {
				const ownEntries = ownKeys.map((key) => [
					key,
					(value as unknown as Record<string, unknown>)[key],
				])
				const serialized = JSON.stringify(Object.fromEntries(ownEntries), null, space)
				stack.push(serialized)
			}
			return stack.join('\n').trim() || ''
		},
		space,
	).replace(/^"(.*)"$/u, '$1')

// oxlint-disable-next-line max-lines-per-function
$(() => {
	const {
		wgRevisionId,
		wgArticleId,
		wgIsProbablyEditable,
		wgNamespaceNumber,
		wgUserName,
		wgPageName,
		wgNamespaceIds,
	} = mw.config.get()
	try {
		if (
			$('.will2Be2Deleted')[0] ||
			(wgRevisionId === 0 && wgArticleId === 0) ||
			!wgIsProbablyEditable ||
			wgNamespaceNumber === 8
		) {
			return
		}

		const $body = $('body')
		$('#mw-notification-area').appendTo($body)
		let loadReason = false

		class FFDWindow extends OO.ui.ProcessDialog {
			static override static = {
				...super.static,
				tagName: 'div',
				name: 'lr-ffd',
				title: wgULS('挂删', '掛删'),
				actions: [
					{
						action: 'cancel',
						label: '取消',
						flags: ['safe', 'close', 'destructive'],
					},
					{
						action: 'submit',
						label: wgULS('确认', '確認'),
						flags: ['primary', 'progressive'],
					},
				],
			}

			declare storage: LocalObjectStorage<boolean>
			declare panelLayout: OO.ui.PanelLayout
			declare reasonsDropdown: OO.ui.DropdownInputWidget
			declare detailsText: OO.ui.TextInputWidget
			declare dbCheckbox: OO.ui.CheckboxInputWidget
			declare enterCheckbox: OO.ui.CheckboxInputWidget
			declare reasonsDropdownMenu: OO.ui.MenuSelectWidget
			declare reason: string
			declare detail: string

			constructor(config: FFDWindowConfig) {
				super(config)
				// Parent constructor
				this.storage = config.data.storage
			}

			override initialize(): this {
				// Parent method
				super.initialize()

				this.panelLayout = new OO.ui.PanelLayout({
					scrollable: false,
					expanded: false,
					padded: true,
				})
				this.reasonsDropdown = new OO.ui.DropdownInputWidget({
					options: [
						{
							data: '',
							label: '其他（请自行说明理由）',
						},
						{
							data: '',
							disabled: true,
							label: '加载中……',
						},
					],
				})
				this.detailsText = new OO.ui.TextInputWidget()
				this.dbCheckbox = new OO.ui.CheckboxInputWidget()
				this.enterCheckbox = new OO.ui.CheckboxInputWidget({
					selected: this.storage.getItem('enterToSubmit') ?? false,
				})

				this.reasonsDropdownMenu = this.reasonsDropdown.dropdownWidget.getMenu()

				const reasonsField = new OO.ui.FieldLayout(this.reasonsDropdown, {
					label: wgULS('挂删理由', '掛删緣由'),
					align: 'top',
				})
				const detailsField = new OO.ui.FieldLayout(this.detailsText, {
					label: wgULS('详情', '詳情'),
					align: 'top',
				})
				const enterField = new OO.ui.FieldLayout(this.enterCheckbox, {
					label: wgULS(
						'理由详情按回车提交（浏览器级设置）',
						'緣由詳情按回車鍵提交（瀏覽器級設置）',
					),
					align: 'inline',
				})

				this.panelLayout.$element.append(
					reasonsField.$element,
					detailsField.$element,
					enterField.$element,
				)

				this.reasonsDropdownMenu.connect(this, {
					toggle: (visible: boolean) => {
						this.dropdownToggle(visible)
					},
				})
				this.detailsText.connect(this, {
					enter: () => {
						this.onEnter()
					},
				})
				this.enterCheckbox.connect(this, {
					change: (selected: string | boolean) => {
						this.setStorage(Boolean(selected))
					},
				})

				this.$body.append(this.panelLayout.$element)
				return this
			}

			updateReasons(reasons: ReasonOption[]): void {
				this.reasonsDropdown.setOptions([
					{
						data: '',
						label: '其他（请自行说明理由）',
					},
					...reasons,
				])
			}

			setStorage(selected: boolean): void {
				this.storage.setItem('enterToSubmit', selected)
			}

			onEnter(): void {
				if (this.enterCheckbox.isSelected()) {
					this.executeAction('submit')
				}
			}

			dropdownToggle(visible: boolean): void {
				if (!visible) {
					this.updateSize()
					return
				}
				// Manually resize
				const newHeight = Number.parseFloat(this.$frame.css('height')) + 300
				this.withoutSizeTransitions(() => {
					this.$frame.css('height', newHeight)
					this.reasonsDropdownMenu.clip()
					$(this.$frame).animate(
						{
							height: newHeight,
						},
						700,
					)
				})
			}

			override getBodyHeight(): number {
				return this.panelLayout.$element.outerHeight(true)!
			}

			override getReadyProcess(data?: OO.ui.Dialog.SetupDataMap): OO.ui.Process {
				return super.getReadyProcess(data).next(() => {
					this.reasonsDropdown.focus()
				}, this)
			}

			override getActionProcess(action?: string): OO.ui.Process {
				if (action === 'cancel') {
					return new OO.ui.Process(() => {
						this.close({ action })
					}, this)
				}
				if (action === 'submit') {
					return new OO.ui.Process(
						$.when(
							(async () => {
								this.reason = this.reasonsDropdown.getValue()
								this.detail = this.detailsText.getValue()
								// 压行
								this.reason = this.reason
									? `${this.reason}${this.detail ? `：${this.detail}` : ''}`
									: this.detail
								try {
									await this.flagTemplate()
									this.close({ action })
									mw.notify(wgULS('即将刷新……', '即將刷新……'), {
										title: wgULS('挂删成功', '掛删成功'),
										type: 'success',
										tag: 'lr-ffd',
									})
									setTimeout(() => location.reload(), 730)
								} catch (error) {
									console.error('[FlagForDeletion] Error:', error)
									throw new OO.ui.Error(error as string)
								}
							})(),
						).promise(),
						this,
					)
				}
				// Fallback to parent handler
				return super.getActionProcess(action)
			}

			async flagTemplate(): Promise<void> {
				const api = new mw.Api()
				const result = (await api.postWithToken('csrf', {
					action: 'edit',
					assertuser: wgUserName!,
					format: 'json',
					title: wgPageName,
					text: `<noinclude>{{即将删除|1=${this.reason}|user=${wgUserName}}}</noinclude>`,
					summary: `挂删：${this.reason}`,
					nocreate: true,
					watchlist: 'nochange',
					tags: 'Automation tool',
					contentmodel: 'wikitext',
				})) as { error?: { code: string } }
				if (result.error) {
					throw result.error.code
				}
			}
		}

		const storage = new LocalObjectStorage<boolean>('AnnTools-registerToDelete')

		const windowManager = new OO.ui.WindowManager()
		$body.append(windowManager.$element)
		const ffdDialog = new FFDWindow({
			size: 'medium',
			data: { storage },
		})
		windowManager.addWindows([ffdDialog])

		const loadReasons = async (): Promise<void> => {
			const response = (await new mw.Api().post({
				action: 'parse',
				assertuser: wgUserName!,
				page:
					wgNamespaceNumber === wgNamespaceIds.file
						? 'MediaWiki:Filedelete-reason-dropdown'
						: 'MediaWiki:Deletereason-dropdown',
				prop: 'text',
			})) as { parse: { text: { '*': string } } }
			const container = $('<div>')
			container.html(response.parse.text['*'])
			const result: ReasonOption[] = []
			const getReason = (element: HTMLElement): void => {
				const text = element.textContent.trim()
				result.push({
					data: text,
					label: text,
				})
			}
			container
				.children('.mw-parser-output')
				.children('ul')
				.children('li')
				.each((_, element) => {
					const $element = $(element)
					if ($element.children('ul').length > 0) {
						result.push({
							optgroup: $element.clone().find('*').remove().end().text().trim(),
						})
						$element
							.children('ul')
							.children('li')
							.each((__, child) => {
								getReason(child)
							})
					} else {
						getReason(element)
					}
				})
			ffdDialog.updateReasons(result)
		}

		const portletLink = mw.util.addPortletLink(
			'p-cactions',
			'#',
			wgULS('挂删', '掛删'),
			'ca-lr-ffd',
			`${wgULS('挂删本页', '掛删本頁')}[alt-shift-d]`,
		)
		if (portletLink) {
			$(portletLink).on('click', (event) => {
				event.preventDefault()
				windowManager.openWindow(ffdDialog)
				$body.css('overflow', 'auto')
				if (!loadReason) {
					loadReason = true
					void loadReasons()
				}
			})
		}
	} catch (error) {
		void oouiDialog.alert(`错误信息：<br>${oouiDialog.sanitize(parseError(error))}`, {
			title: '挂删工具发生错误',
		})
		console.error('[FlagForDeletion] Setup error:', error)
	}
})

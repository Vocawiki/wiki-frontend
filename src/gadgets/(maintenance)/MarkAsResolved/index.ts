/**
 * 进入代码仓库前的贡献者见 https://voca.wiki/MediaWiki:Gadget-MarkAsResolved.js?action=history
 */

// oxlint-disable typescript/only-throw-error -- 与原实现一致，直接抛出`mw.Api`的错误码字符串

interface SectionCache {
	status: string | undefined
	archiveOffset: number
	precomment: string
	comment: string
}

// oxlint-disable-next-line max-lines-per-function
$(() => {
	const { wgPageName, wgRevisionId, wgCurRevisionId, wgUserName, wgArticleId } = mw.config.get()
	if (wgPageName !== 'Vocawiki:讨论版') {
		return
	}
	if (wgCurRevisionId !== wgRevisionId) {
		return
	}
	const $body = $('body')
	$('#mw-notification-area').appendTo($body)
	const api = new mw.Api()

	const caches: Record<string, SectionCache> = {}

	class MARWindow extends OO.ui.ProcessDialog {
		static override static = {
			...super.static,
			tagName: 'div',
			name: 'AnnTools_MarkAsResolved',
			title: wgULS('公共讨论页段落状态标记工具', '公共討論頁段落狀態標記工具'),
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

		static statusList: [string, string][] = [
			['r', wgULS('问题已解决', '問題已解決')],
			['p', wgULS('问题已答复', '問題已答覆')],
			['a', wgULS('请求被接受', '請求被接受')],
			['s', wgULS('请求被搁置', '請求被擱置')],
			['w', wgULS('请求被撤回', '請求被撤回')],
			['d', wgULS('请求被拒绝', '請求被拒絕')],
			['n', wgULS('无人回复', '無人回覆')],
		]

		static archiveOffsetsFromStatus: Record<string, number> = {
			...Object.fromEntries(MARWindow.statusList.map(([status]) => [status, 3])),
			n: 10,
			s: 10,
			c: 10,
		}

		static boldLabel = (text: string): JQuery => $('<span>').addClass('AnnTools_bolb').text(text)

		panelLayout = new OO.ui.PanelLayout({
			scrollable: false,
			expanded: false,
			padded: true,
		})

		sectionTitleWidget = new OO.ui.Widget({
			classes: ['AnnTools_paragraphs'],
		})

		get sectionTitle(): string | undefined {
			return this.sectionTitleWidget.getData() as string | undefined
		}

		statusRadioSelect = new OO.ui.RadioSelectWidget({
			items: MARWindow.statusList.map(
				([data, label]) =>
					new OO.ui.RadioOptionWidget({
						data,
						label,
					}),
			),
			classes: ['AnnTools_RadioSelectWidget_column_2'],
		})

		get status(): string | undefined {
			const item = this.statusRadioSelect.findSelectedItem() as OO.ui.RadioOptionWidget | null
			return item?.getData() as string | undefined
		}

		get statusLabel(): string | undefined {
			const item = this.statusRadioSelect.findSelectedItem() as OO.ui.RadioOptionWidget | null
			return item?.getLabel() as string | undefined
		}

		archiveOffsetNumberInput = new OO.ui.NumberInputWidget({
			min: 1,
			max: 30,
			step: 1,
			value: '3',
		})

		get archiveOffset(): number {
			const value = Math.round(Number(this.archiveOffsetNumberInput.getValue()))
			return Math.max(1, Math.min(30, value))
		}

		precommentMultilineTextInput = new OO.ui.MultilineTextInputWidget({
			placeholder: wgULS('（但是如果不写就啥也没有）', '（但是如果不寫就啥也沒有）'),
			autosize: true,
		})

		get precomment(): string {
			return this.precommentMultilineTextInput.getValue()
		}

		commentTextInput = new OO.ui.TextInputWidget({
			placeholder: wgULS('（但是如果不写就啥也没有）', '（但是如果不寫就啥也沒有）'),
		})

		get comment(): string {
			return this.commentTextInput.getValue()
		}

		override initialize(): this {
			super.initialize()
			const fields: [OO.ui.Widget, string][] = [
				[this.sectionTitleWidget, wgULS('段落标题：', '段落標題：')],
				[this.statusRadioSelect, wgULS('标记状态：', '標記狀態：')],
				[
					this.archiveOffsetNumberInput as unknown as OO.ui.Widget,
					wgULS('存档用时：', '存檔用時：'),
				],
				[this.precommentMultilineTextInput, wgULS('前置留言：', '前置留言：')],
				[this.commentTextInput, wgULS('内置留言：', '內置留言：')],
			]
			this.panelLayout.$element.append(
				...fields.map(
					([fieldWidget, labelText]) =>
						new OO.ui.FieldLayout(fieldWidget, {
							label: MARWindow.boldLabel(labelText),
							align: 'top',
						}).$element,
				),
			)

			this.statusRadioSelect.on('choose', (item: OO.ui.RadioOptionWidget) => {
				this.archiveOffsetNumberInput.setValue(
					String(MARWindow.archiveOffsetsFromStatus[item.getData() as string] ?? 3),
				)
			})
			this.precommentMultilineTextInput.on('resize', () => {
				this.updateSize()
			})

			this.$body.append(this.panelLayout.$element)
			return this
		}

		override getBodyHeight(): number {
			return this.panelLayout.$element.outerHeight(true)!
		}

		override getSetupProcess(data?: OO.ui.Dialog.SetupDataMap): OO.ui.Process {
			return super.getSetupProcess(data).next(() => {
				if (this.sectionTitle && Reflect.has(caches, this.sectionTitle)) {
					const cache = caches[this.sectionTitle]!
					if (cache.status) {
						this.statusRadioSelect.selectItemByData(cache.status)
					}
					this.archiveOffsetNumberInput.setValue(String(cache.archiveOffset))
					this.precommentMultilineTextInput.setValue(cache.precomment)
					this.commentTextInput.setValue(cache.comment)
				}
			}, this)
		}

		override getActionProcess(action?: string): OO.ui.Process {
			if (action === 'cancel') {
				return new OO.ui.Process(() => this.close({ action }).closed.promise()).next(() => {
					caches[this.sectionTitle!] = {
						status: this.status,
						archiveOffset: this.archiveOffset,
						precomment: this.precomment,
						comment: this.comment,
					}
					this.statusRadioSelect.selectItem()
					this.archiveOffsetNumberInput.setValue('3')
					this.precommentMultilineTextInput.setValue('')
					this.commentTextInput.setValue('')
				})
			}
			if (action === 'submit') {
				return new OO.ui.Process(
					$.when(
						(async () => {
							if (!this.status) {
								throw new OO.ui.Error(wgULS('请选择一个状态', '請選擇一個狀態'))
							}
							const parsed = (await api.post({
								action: 'parse',
								assertuser: mw.config.get('wgUserName')!,
								format: 'json',
								pageid: mw.config.get('wgArticleId'),
								prop: 'sections',
							})) as { parse: { sections: { anchor: string; index: string }[] } }
							const toclist = Object.fromEntries(
								parsed.parse.sections.map(({ anchor, index }) => [anchor, index]),
							)
							if (!Reflect.has(toclist, this.sectionTitle ?? '')) {
								throw new OO.ui.Error(
									wgULS(
										'小工具无法根据段落标题找到该段落，请移除该段落标题内的模板后再行操作……',
										'小工具無法根據段落標題找到該段落，請移除該段落標題內的模板後再行操作……',
									),
									{
										recoverable: false,
									},
								)
							}
							const section = toclist[this.sectionTitle!]!
							try {
								await this.markAsResolved({ section })
								this.close({ action })
								mw.notify(wgULS('即将刷新……', '即將刷新……'), {
									title: wgULS('标记成功', '標記成功'),
									type: 'success',
									tag: 'AnnTools_MarkAsResolved',
								})
								setTimeout(() => location.reload(), 730)
							} catch (error) {
								console.error('[MarkAsResolved] Error:', error)
								throw new OO.ui.Error(error as string)
							}
						})(),
					).promise(),
					this,
				)
			}
			return super.getActionProcess(action)
		}

		async markAsResolved({ section }: { section: string }): Promise<void> {
			const result = (await api.postWithToken('csrf', {
				action: 'edit',
				assertuser: wgUserName!,
				pageid: wgArticleId,
				section,
				summary: `标记讨论串「/* ${this.sectionTitle} */」状态为【${this.statusLabel}】`,
				tags: 'Automation tool',
				nocreate: true,
				appendtext: `${this.precomment.length > 0 ? `\n:${this.precomment}——~~~~` : ''}\n\n{{MarkAsResolved|time={{subst:#timel:Ymd}}|status=${this.status}|archive-offset=${this.archiveOffset}|comment=${this.comment}|sign=~~~~}}`,
			})) as { error?: { code: string } }
			if (result.error) {
				throw result.error.code
			}
		}

		setSectionTitle(sectionTitle: string): void {
			this.sectionTitleWidget.setData(sectionTitle)
			this.sectionTitleWidget.$element.text(sectionTitle)
		}
	}

	const windowManager = new OO.ui.WindowManager()
	$body.append(windowManager.$element)
	const marDialog = new MARWindow({
		size: 'large',
	})
	windowManager.addWindows([marDialog])
	for (const { self, sectionTitle } of window.libDiscussionUtil.getDiscussionHeader([
		'saveNotice',
		'MarkAsResolved',
	])) {
		const $button = $('<a>')
		$button
			// oxlint-disable-next-line eslint/no-script-url -- 与原实现一致，用伪协议避免跳转
			.attr('href', 'javascript:void(0)')
			.prop('draggable', false)
			.addClass('AnnTools_MarkAsResolved')
			.text(wgULS('标记状态', '標記狀態'))
		const $targetButton = self.find('.oo-ui-buttonElement-button').first()
		if ($targetButton[0]) {
			$targetButton.after('<span class="mw-editsection-divider"> | </span>').after($button)
		}
		$button.on('click', () => {
			if (!marDialog.isVisible()) {
				marDialog.setSectionTitle(sectionTitle!)
				windowManager.openWindow(marDialog)
			}
			return false
		})
		const $quicksave = self.find('.AnnTools_QuickSave')
		if ($quicksave[0]) {
			const $divider = $quicksave.next('.mw-editsection-divider')
			if ($divider.length > 0) {
				self
					.find('.mw-editsection .mw-editsection-bracket')
					.first()
					.after($divider)
					.after($quicksave)
			}
		}
	}
})

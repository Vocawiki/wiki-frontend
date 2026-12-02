/**
 * 进入代码仓库前的贡献者见 https://voca.wiki/MediaWiki:Gadget-libOOUIDialog.js?action=history
 */

/**
 * 使用OOUI实现的异步`alert`、`confirm`和`prompt`。
 * @deprecated 即将弃用，请勿在新的小工具中使用
 */
// oxlint-disable eslint/no-await-in-loop -- 对话框需排队依次弹出，语义上就是串行
// oxlint-disable typescript/no-unsafe-call typescript/no-unsafe-member-access typescript/no-unsafe-assignment typescript/no-unsafe-return -- 本文件是即将弃用的JavaScript小工具，`base`的成员是动态添加的
;(() => {
	/** 同一时刻只允许一个对话框，其余请求排队 */
	let running = false
	const resArray = []
	const sizes = ['small', 'medium', 'large', 'larger']

	window.oouiDialog = Object.fromEntries(
		['alert', 'confirm', 'prompt'].map((method) => [
			method,
			async (textORjQuery, _option) => {
				const option = $.isPlainObject(_option) ? _option : {}
				const base = {
					size: 'medium',
				}
				if (option.allowFullscreen === true) {
					base.size = [...sizes, 'full'].includes(option.size) ? option.size : 'small'
				} else {
					const rect = OO.ui.Element.static.getDimensions(window).rect
					const windowWidth = rect.right - rect.left
					const acceptableSize = sizes.filter(
						(size) => OO.ui.WindowManager.static.sizes[size].width < windowWidth,
					)
					base.size = sizes.includes(option.size)
						? acceptableSize.length > 0
							? acceptableSize.includes(option.size)
								? option.size
								: acceptableSize.at(-1)
							: 'small'
						: 'small'
				}
				if (method === 'prompt') {
					const config = $.extend(
						{
							autocomplete: false,
						},
						$.isPlainObject(option.textInput) ? option.textInput : {},
					)
					base.textInput = new OO.ui.TextInputWidget(config)
					if (option.required) {
						base.textInput.setIndicator(config.indicator || 'required')
						base.textInput.setValidation(config.validate || 'non-empty')
					}
				}
				await new Promise((resolve) => {
					if (running) {
						resArray.push(resolve)
					} else {
						running = true
						resolve()
					}
				})
				try {
					let result
					for (;;) {
						result = await OO.ui[method](
							textORjQuery instanceof $ ? textORjQuery : $('<p>').html(textORjQuery),
							$.extend(
								{
									title: 'Vocawiki提醒您',
								},
								option,
								base,
							),
						)
						if (!base.textInput || result === null) {
							break
						}
						try {
							await base.textInput.getValidity()
							break
						} catch {
							await OO.ui.alert(
								$('<p>').html('您没有在刚才的输入框内填写符合要求的信息，请重新填写！'),
								$.extend({}, option, base, {
									title: '未填写符合要求的信息',
									textInput: null,
								}),
							)
						}
					}
					return result
				} finally {
					if (resArray.length > 0) {
						resArray.shift()()
					} else {
						running = false
					}
				}
			},
		]),
	)

	const sanity = $('<span>')
	window.oouiDialog.sanitize = (text) => sanity.text(text).html()
})()

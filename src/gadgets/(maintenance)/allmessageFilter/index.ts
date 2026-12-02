/**
 * 进入代码仓库前的贡献者见 https://voca.wiki/MediaWiki:Gadget-allmessageFilter.js?action=history
 */

/**
 * 过滤系统消息（Special:所有消息）的工具，替换掉MediaWiki自带的分页
 */

interface AllMessage {
	name: string
	'*': string
}

const setPrevEnabled = (enabled: boolean): void => {
	if (enabled) {
		$('.TablePager_nav-prev div')
			.removeClass('TablePager_nav-disabled')
			.addClass('TablePager_nav-enabled')
	} else {
		$('.TablePager_nav-prev div')
			.removeClass('TablePager_nav-enabled')
			.addClass('TablePager_nav-disabled')
	}
}

const setNextEnabled = (enabled: boolean): void => {
	if (enabled) {
		$('.TablePager_nav-next div')
			.removeClass('TablePager_nav-disabled')
			.addClass('TablePager_nav-enabled')
	} else {
		$('.TablePager_nav-next div')
			.removeClass('TablePager_nav-enabled')
			.addClass('TablePager_nav-disabled')
	}
}

// oxlint-disable-next-line max-lines-per-function
const run = (): void => {
	if (
		mw.config.get('wgNamespaceNumber') !== -1 ||
		mw.config.get('wgCanonicalSpecialPageName') !== 'Allmessages'
	) {
		return
	}

	mw.util.addCSS(
		[
			'.TablePager_nav {',
			'    user-select: none;',
			'}',
			'.TablePager_nav-enabled {',
			'    cursor: pointer;',
			'}',
			'#mw-allmessages-filter-status {',
			'    color: red;',
			'}',
		].join('\n'),
	)

	const $container = $('<fieldset/>')
	const api = new mw.Api()
	const perPage = Number($('#mw-table_pager_limit_label').val())
	let index = 0
	let filter = ''
	let regexp: RegExp
	let messages: AllMessage[] = []

	const updatePagerState = (): void => {
		if (messages.length <= perPage) {
			setNextEnabled(false)
			setPrevEnabled(false)
		} else if (index === 0) {
			setPrevEnabled(false)
			setNextEnabled(true)
		} else if (index + perPage < messages.length) {
			setPrevEnabled(true)
			setNextEnabled(true)
		} else {
			setPrevEnabled(true)
			setNextEnabled(false)
		}
	}

	const render = (pageMessages: AllMessage[]): void => {
		updatePagerState()
		const $head = $('#mw-allmessagestable thead')
		if ($head.find('tr').length !== 1) {
			$head.find('td:first').removeAttr('rowspan')
			$head.find('tr:first td:last').text('当前信息文字')
			$head.find('tr:not(:first)').remove()
		}
		const $list = $('#mw-allmessagestable tbody')
		$list.empty()
		for (const { name, '*': text } of pageMessages) {
			const $row = $('<tr/>')
			$row.attr('id', name).append('<td class="am_title"></td><td class="am_default"></td>')
			$('<a/>')
				.addClass('external')
				.attr({
					href: `${mw.config.get('wgServer')}${mw.config.get('wgScriptPath')}/MediaWiki:${name}`,
					rel: 'nofollow',
				})
				.html(name.replace(regexp, `<span style="font-weight: bold;">${filter}</span>`))
				.appendTo($row.find('.am_title'))
			$row.find('.am_default').text(text)
			$list.append($row)
		}
	}

	const initPager = (): void => {
		if (!$('#mw-allmessages-form')[0]) {
			return
		}
		$('#mw-allmessages-form').remove()
		$('.TablePager_nav td').remove()
		$('.TablePager_nav tr').append(
			'<td style="width: 50%;" class="TablePager_nav-prev"><div class="TablePager_nav-disabled">上一页</div></td><td style="width: 50%;" class="TablePager_nav-next"><div class="TablePager_nav-disabled">下一页</div></td>',
		)
		$('.TablePager_nav-prev div').on('click', function (event) {
			if ($(this).hasClass('TablePager_nav-disabled')) {
				// 等价于`return false`
				event.preventDefault()
				event.stopPropagation()
				return
			}
			index = Math.max(index - perPage, 0)
			render(messages.slice(index, index + perPage))
		})
		$('.TablePager_nav-next div').on('click', function (event) {
			if ($(this).hasClass('TablePager_nav-disabled')) {
				// 等价于`return false`
				event.preventDefault()
				event.stopPropagation()
				return
			}
			index += perPage
			render(messages.slice(index, index + perPage))
		})
	}

	$('.mw-htmlform-ooui-wrapper').after($container)
	$container.append('<legend>搜索</legend>')
	const $table = $('<table/>')
	$container.append($table)
	$table.append('<tr></tr><tr></tr>')
	$('<td/>')
		.addClass('mw-label')
		.html('<label for="mw-allmessages-filter">以含有此字符串过滤：</label>')
		.appendTo($table.find('tr:first'))
	$('<td/>')
		.addClass('mw-input')
		.html('<input size="20" value="" id="mw-allmessages-filter">')
		.appendTo($table.find('tr:first'))
	$('<td/>').appendTo($table.find('tr:last'))
	const $submit = $('<button/>')
	$submit.text('搜索')
	$('<td/>').addClass('mw-input').append($submit).appendTo($table.find('tr:last'))
	const $input = $('#mw-allmessages-filter')

	const search = async (): Promise<void> => {
		const value = $input.val()
		if (!value) {
			void oouiDialog.alert('请输入内容以搜索系统消息')
			return
		}
		$('#mw-allmessages-filter-status').remove()
		initPager()
		filter = String(value)
		// oxlint-disable-next-line eslint/require-unicode-regexp -- 用户输入的任意正则，加`u`会改变既有语义并拒绝原本可用的写法
		regexp = new RegExp(filter, 'i')
		$container.append('<div id="mw-allmessages-filter-status">正在加载中……</div>')
		try {
			const data = (await api.post({
				action: 'query',
				assertuser: mw.config.get('wgUserName')!,
				format: 'json',
				meta: 'allmessages',
				amfilter: filter,
			})) as { query: { allmessages: AllMessage[] } }
			messages = data.query.allmessages
			index = 0
			$('#mw-allmessages-filter-status').remove()
			render(messages.slice(index, index + perPage))
		} catch (error) {
			console.error(error)
			$('#mw-allmessages-filter-status').remove()
			$container.append('<div id="mw-allmessages-filter-status">发生错误，请重试！</div>')
		}
	}

	$submit.on('click', () => {
		void search()
	})
	$input.on('keypress', (event) => {
		if (event.key === 'Enter') {
			$submit.trigger('click')
		}
	})
}

// 原实现刻意等待`load`而非`DOMContentLoaded`
if (document.readyState === 'complete') {
	run()
} else {
	$(window).on('load', run)
}

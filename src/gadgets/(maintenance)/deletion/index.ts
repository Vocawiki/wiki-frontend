/**
 * 进入代码仓库前的贡献者见 https://voca.wiki/MediaWiki:Gadget-deletion.js?action=history
 */

/*
 * 本小工具的请求必须串行：翻页依赖上一次请求返回的`continue`，
 * 批量删除也要逐页提交以免触发限流，故关闭并发相关的lint。
 */
// oxlint-disable eslint/no-await-in-loop max-depth -- 见上

const deduplicate = <T>(iterable: Iterable<T>): T[] => [...new Set(iterable).values()]
const generatePageLinkSelector = (title: string): string =>
	deduplicate([encodeURI(title), mw.util.wikiUrlencode(title)])
		.map((selector) => `a[href$="/${selector}"]`)
		.join(',')

interface CandidatePage {
	title: string
	pageid: number
	revisions: { user: string }[]
}

interface FlaggedPage {
	title: string
	user: string
	isTrusted: boolean
	reason: string
}

interface ParsedPage {
	parse: { text: { '*': string } }
}

// oxlint-disable-next-line max-lines-per-function
$(() => {
	void (async () => {
		const { wgIsArticle, wgUserGroups, wgPageName, wgUserName, wgTitle } = mw.config.get()
		if (!wgIsArticle || !wgUserGroups?.includes('sysop') || !$('.mw-category-generated > div')[0]) {
			return
		}

		let globalDeletionLock = false
		const DELCATS: Record<string, string> = {
			'https://voca.wiki/': '即将删除的页面',
		}
		// Make sure that all links open in a new tab when locked
		$('body').on('click', 'a', (event) => {
			if (!globalDeletionLock) return
			return window.open((event.target as HTMLAnchorElement).href, '_blank') ? false : undefined
		})

		const api = new mw.Api()
		const $root = $('.mw-category-generated')
		const $items = $root.find('li')
		const $control = $("<p id='batdel-control'>")
		const portletLink = mw.util.addPortletLink(
			'p-cactions',
			'#',
			wgULS('批量删除本分类下页面', '批次刪除本分類下頁面'),
			'ca-batdel',
			wgULS('批量删除本分类下页面', '批次刪除本分類下頁面'),
		)
		const $portlet = portletLink ? $(portletLink) : $()
		$portlet.addClass('sysop-show')
		const $portletAnchor = $portlet.find('a')
		const pages: FlaggedPage[] = []

		// Auto load flag status (for delcats)
		const isDelCat = wgTitle === DELCATS[location.hostname]
		if (isDelCat) {
			globalDeletionLock = true
			$portletAnchor.text(wgULS('正在加载中……', '正在加載中……'))

			// Find all users with rollback perms (patroller+)
			const trustedUsers = await (async (): Promise<string[]> => {
				const result: string[] = []
				const eol = Symbol('eol')
				let aufrom: string | typeof eol | undefined
				while (aufrom !== eol) {
					const response = (await api.post({
						action: 'query',
						assertuser: wgUserName!,
						list: 'allusers',
						aurights: 'rollback',
						aulimit: 'max',
						aufrom,
					})) as {
						continue?: { aufrom?: string }
						query: { allusers: { name: string }[] }
					}
					aufrom = response.continue ? response.continue.aufrom : eol
					result.push(...response.query.allusers.map(({ name }) => name))
				}
				return result
			})()

			// Query candidate pages in the delcat
			const candidatePages = await (async (): Promise<CandidatePage[]> => {
				const result: CandidatePage[] = []
				const eol = Symbol('eol')
				let gcmcontinue: string | typeof eol | undefined
				while (gcmcontinue !== eol) {
					const response = (await api.post({
						action: 'query',
						assertuser: wgUserName!,
						format: 'json',
						rvprop: 'user',
						prop: 'revisions',
						generator: 'categorymembers',
						gcmtitle: wgPageName,
						gcmprop: 'ids|title',
						gcmtype: 'page|subcat|file',
						gcmlimit: 'max',
						gcmcontinue,
					})) as {
						continue?: { gcmcontinue?: string }
						query: { pages: Record<string, CandidatePage> }
					}
					gcmcontinue = response.continue ? response.continue.gcmcontinue : eol
					result.push(...Object.values(response.query.pages))
				}
				return result.filter(({ title }) => document.querySelector(generatePageLinkSelector(title)))
			})()

			for (const { title, pageid, revisions } of candidatePages) {
				const { user } = revisions[0]!
				for (let retryTimes = 0; retryTimes < 3; retryTimes++) {
					try {
						const response = (await api.post({
							action: 'parse',
							assertuser: wgUserName!,
							pageid,
							prop: 'text',
						})) as ParsedPage
						const $html = $(response.parse.text['*']).children('.infoBox.regToDel')
						const $reason = $html.find('#reason')
						const $actor = $html.find('#actor a').first()
						const reason = $reason.text().trim()
						const actor = $actor.text().trim()
						const $link = $(generatePageLinkSelector(title))
						if ($reason.length === 1 && $actor.length === 1 && reason && actor) {
							const isTrusted = user === actor && trustedUsers.includes(user)
							pages.push({
								title,
								user,
								isTrusted,
								reason,
							})
							$link.addClass('batdel-checked')
							if (isTrusted) {
								// Flag is trusted
								$link.after(
									`<div>${wgULS('挂删人', '掛刪人')}：<a href="/User:${user}" class="mw-userlink batdel-bypass"><bdi>${user}</bdi></a></div><div>${wgULS('挂删理由', '掛刪理由')}：${reason}</div>`,
								)
							} else {
								// Flag is not trusted, do not delete
								$link
									.prop('target', '_blank')
									.after(
										`<div class="batdel-error">${wgULS('禁止删除：该次挂删不可靠，请手动检查', '禁止刪除：該次掛刪不可靠，請手動檢查')}（${user === actor ? wgULS('最后编辑者没有巡查权限', '最後編輯者沒有巡查權限') : wgULS('最后编辑者与挂删人不符', '最後編輯者與掛刪人不符')}）</div>`,
									)
								console.warn(`[BatchDelete] ${title} does not have a trusted flag`)
							}
						} else {
							pages.push({
								title,
								user: actor,
								isTrusted: false,
								reason,
							})
							$link
								.addClass('batdel-bypass')
								.prop('target', '_blank')
								.after(
									`<div class="batdel-error">${wgULS('禁止删除：该次挂删不可靠，请手动检查（挂删模板未给出理由或挂删人）', '禁止刪除：該次掛刪不可靠，請手動檢查（掛刪模板未給出理由或掛刪人）')}</div>`,
								)
							console.warn(`[BatchDelete] ${title} has empty reason or actor`)
						}
						break
					} catch (error) {
						console.error('[BatchDelete]', error)
					}
				}
			}

			// For unprocessed links
			$items.find('a:not(.batdel-bypass, .batdel-checked)').each((_, element) => {
				const $link = $(element)
				$link
					.prop('target', '_blank')
					.after(
						`<div class="batdel-error">${wgULS('禁止删除：无法获取页面挂删信息', '禁止刪除：無法獲取頁面掛刪信息')}</div>`,
					)
				console.warn(`[BatchDelete] ${$link.text()} is not processed`)
			})

			globalDeletionLock = false

			// Fire hook for userlink gadget
			mw.hook('wikipage.content').fire($('.mw-userlink.batdel-bypass'))
			// Restore portlet link text
			$portletAnchor.text(wgULS('批量删除本分类下页面', '批次刪除本分類下頁面'))
		}

		// Deletion buttons
		// oxlint-disable-next-line max-lines-per-function
		$portlet.on('click', () => {
			if ($('#batdel-control')[0] || globalDeletionLock) {
				return
			}

			// Initialise UI
			const $selectedNum = $('<span>0</span>')
			const $totalNum = $('<span>?</span>')
			const $toggleSelection = $(`<button>${wgULS('全选/全不选', '全選/全不選')}</button>`)
			const $runDeletion = $('<button>提交</button>')
			const $cancelDeletion = $('<button>取消</button>')
			$control
				.empty()
				.append(
					`${wgULS('请选择要删除的页面', '請選擇要刪除的頁面')} [`,
					$selectedNum,
					'/',
					$totalNum,
					'] ',
					$toggleSelection,
					$runDeletion,
					$cancelDeletion,
				)
				.prependTo($root)
			$('body').addClass('batdel-body')

			// Add checkboxes
			$items
				.each((_, element) => {
					$(element).prepend(
						$("<input type='checkbox' class='batdel-select'>").prop(
							'disabled',
							$(element).find('.batdel-error')[0],
						),
					)
				})
				.find('.stub')
				.toggleClass('stub _stub')
			const $checkboxes = $items.find('.batdel-select:not(:disabled)')
			$totalNum.text($checkboxes.length)
			$checkboxes.on('change', () => {
				$selectedNum.text($checkboxes.filter(':checked').length)
			})
			$root
				.children('div')
				.children('p')
				.each((_, element) => {
					$(
						`<button class="batdel-controlButton">${wgULS('全选/全不选本类别页面', '全選/全不選本類別頁面')}</button>`,
					)
						.on('click', (event) => {
							$(event.target)
								.closest('.mw-category-generated > div')
								.find('.batdel-select:not(:disabled)')
								.each((__, checkbox) => {
									$(checkbox).prop('checked', !(checkbox as HTMLInputElement).checked)
								})
								.trigger('change')
						})
						.appendTo(element)
				})

			// Functional code for buttons
			$toggleSelection.on('click', () => {
				$items
					.find('.batdel-select:not(:disabled)')
					.each((_, element) => {
						$(element).prop('checked', !(element as HTMLInputElement).checked)
					})
					.trigger('change')
			})
			$cancelDeletion.on('click', () => {
				if (globalDeletionLock) {
					return
				}
				$control.remove()
				$('.batdel-controlButton').remove()
				$root.find('._stub').toggleClass('stub _stub')
				$items.find('.batdel-select').remove()
				$('.batdel-disabled').removeClass('batdel-disabled')
				$('body').removeClass('batdel-body')
			})
			// oxlint-disable-next-line max-lines-per-function
			const runDeletion = async (): Promise<void> => {
				if (
					globalDeletionLock ||
					!(await oouiDialog.confirm(
						`${wgULS('您确定要删除这些页面吗？', '您確定要刪除這些頁面嗎？')}（${wgULS('选中了', '選中了')}${$items.find('.batdel-select:checked').length}${wgULS('个页面', '個頁面')}）`,
						{
							title: wgULS('批量删除分类页面工具', '批次刪除分類頁面工具'),
						},
					))
				) {
					return
				}

				let deletionReason = isDelCat
					? ''
					: await oouiDialog.prompt(wgULS('请输入删除理由', '請輸入刪除理由'), {
							title: wgULS('批量删除分类页面工具', '批次刪除分類頁面工具'),
							size: 'medium',
							required: true,
						})

				// Temporary fix, remove after libOOUIDialog is fixed
				// oxlint-disable-next-line eslint/no-unmodified-loop-condition -- 仅`deletionReason`会在循环体内被改写，`isDelCat`是常量
				while (!isDelCat && deletionReason === '') {
					deletionReason = await oouiDialog.prompt(wgULS('请输入删除理由', '請輸入刪除理由'), {
						title: wgULS('批量删除分类页面工具', '批次刪除分類頁面工具'),
						size: 'medium',
						required: true,
					})
				}

				if (deletionReason === null) {
					return
				}
				deletionReason = deletionReason ? `（${deletionReason}）` : ''

				globalDeletionLock = true

				const $spinner = $(
					'<img src="https://voca.wiki/images/d/d1/Windows_10_loading.gif" style="height: 1em; margin-top: -.25em;">',
				)
				const $status = $('<span>')

				$root.find('.batdel-result').remove()
				$root.find('.batdel-select').prop('disabled', true)
				$control.append('<br>', $spinner, $status)
				$root.find('a:not(.batdel-bypass)').each((_, element) => {
					const $self = $(element)
					if (!$self.closest('li').find('.batdel-select:checked')[0]) {
						$self.addClass('batdel-disabled')
					}
				})
				try {
					$status.text(
						wgULS(
							'正在删除，已完成删除的页面将会被删除线划去……',
							'正在刪除，已完成刪除的頁面將會被刪除線划去……',
						),
					)
					for (const element of $root.find('a').not('.batdel-bypass, .batdel-disabled')) {
						const $self = $(element)
						if (!$self.text().trim()) {
							return
						}
						$self.css('margin-right', '1em')
						// oxlint-disable-next-line typescript/no-deprecated -- mw.Uri 随 ResourceLoader 提供，且需与 MediaWiki 的链接解析保持一致
						const uri = new mw.Uri(String($self.prop('href')))
						const url = new URL(String(uri))
						const target = decodeURIComponent(
							(url.searchParams.has('title')
								? url.searchParams.get('title')
								: url.pathname.replace(/^\//u, ''))!,
						).replaceAll('_', ' ')
						const page = pages.find(({ title }) => title === target)!
						try {
							await api.postWithToken(
								'csrf',
								{
									action: 'delete',
									assertuser: wgUserName!,
									format: 'json',
									title: target,
									tags: 'Automation tool',
									reason: `批量删除【${wgPageName}】下的页面${
										isDelCat && page.isTrusted && page.reason && page.user
											? `（[[User_talk:${page.user}|${page.user}]]的挂删理由：${page.reason} ）`
											: deletionReason
									}`,
								},
								{
									timeout: 99_999,
								},
							)
							$self
								.css('text-decoration', 'line-through')
								.after(
									`<span class="batdel-result batdel-success">${wgULS('删除成功', '刪除成功')}</span>`,
								)
						} catch (error) {
							$self.after(
								`<span class="batdel-result batdel-error"> ${wgULS('删除失败', '刪除失敗')}：${error instanceof Error ? `${error} ${error.stack!.split('\n')[1]!.trim()}` : JSON.stringify(error)}</span>`,
							)
						}
					}
					$spinner.remove()
					$status.addClass('batdel-success').text(wgULS('删除已完成！', '刪除已完成！'))
				} catch (error) {
					$spinner.remove()
					$status.text(
						`${wgULS('发生错误', '發生錯誤')}：${error instanceof Error ? `${error} ${error.stack!.split('\n')[1]!.trim()}` : JSON.stringify(error)}`,
					)
				}
			}

			$runDeletion.on('click', () => {
				void runDeletion()
			})

			// Prevent default
			return false
		})
	})()
})

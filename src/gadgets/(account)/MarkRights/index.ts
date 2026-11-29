/**
 * 进入代码仓库前的贡献者见 https://voca.wiki/MediaWiki:Gadget-MarkRights.js?action=history
 */

/**
 * 修改自
 * https://zh.wikipedia.org/w/index.php?title=MediaWiki:Gadget-MarkRights.js&oldid=88889802
 *
 * 在最近修改、监视列表、条目历史记录等位置以特殊格式显示有特殊权限的用户
 */

/** 每次API请求查询的用户数上限 */
const USERS_PER_REQUEST = 50
const USERLINK_SELECTOR = 'a.mw-userlink:not(.mw-anonuserlink)'

interface UserGroup {
	list: string[]
	className: string
}

interface ApiUser {
	name: string
	groups?: string[]
}

/**
 * 与原实现一致：先把`%`异常的部分转义以保证`decodeURIComponent`不抛错，
 * 再交给外层的`decodeURIComponent`，因此实际是解码两次。
 */
const decodeSafely = (raw: string): string =>
	decodeURIComponent(
		(() => {
			try {
				return decodeURIComponent(raw)
			} catch {
				return raw.replaceAll(/%(?!\d+)/gu, '%25')
			}
		})(),
	)

/**
 * 从用户页链接中取出用户名
 */
const getUsername = (url: string): string | null => {
	const titleParam = mw.util.getParamValue('title', url)
	if (titleParam) {
		return decodeSafely(titleParam.replace('User:', '').replaceAll('_', ' '))
	}

	const matched = url.match(/User:(.+?)$/u)
	if (matched?.[1]) {
		return decodeSafely(matched[1].replaceAll('_', ' '))
	}
	return null
}

$(() => {
	const groups: Record<string, UserGroup> = {
		// 全站管理型权限
		bureaucrat: { list: [], className: 'markrights-bureaucrat' },
		checkuser: { list: [], className: 'markrights-checkuser' },
		suppress: { list: [], className: 'markrights-suppress' },
		sysop: { list: [], className: 'markrights-sysop' },
		'interface-admin': { list: [], className: 'markrights-interface-admin' },
		widgeteditor: { list: [], className: 'markrights-widgeteditor' },
		// 确认权限
		autoconfirmed: { list: [], className: 'markrights-autoconfirmed' },
		// 机器权限
		bot: { list: [], className: 'markrights-bot' },
	}

	const markUG = (): void => {
		const usernames: string[] = []
		const seen = new Set<string>()
		$(USERLINK_SELECTOR).each((_, link) => {
			const username = link.textContent
			if (seen.has(username)) return
			seen.add(username)
			usernames.push(username)
		})

		const batches: string[][] = []
		for (let index = 0; index < usernames.length; index += USERS_PER_REQUEST) {
			batches.push(usernames.slice(index, index + USERS_PER_REQUEST))
		}

		const collected = (): void => {
			$(USERLINK_SELECTOR).each((_, element) => {
				const username = getUsername($(element).attr('href') ?? '')
				if (!username) return
				for (const group of Object.values(groups)) {
					if (group.list.includes(username)) {
						$(element).append(`<sup class="${group.className}"></sup>`)
					}
				}
			})
		}

		if (batches.length === 0) return

		let pending = batches.length
		const process = (data: { query?: { users?: ApiUser[] } }): void => {
			for (const user of data.query?.users ?? []) {
				if (!user.groups) continue
				for (const [groupName, group] of Object.entries(groups)) {
					if (user.groups.includes(groupName)) {
						group.list.push(user.name)
					}
				}
			}
			pending--
			if (pending <= 0) {
				collected()
			}
		}

		const api = new mw.Api({ userAgent: 'Gadget-MarkRights' })
		for (const batch of batches) {
			api
				.get({
					format: 'json',
					action: 'query',
					list: 'users',
					usprop: 'groups',
					ususers: batch.join('|'),
				})
				.done(process)
		}
	}

	mw.hook('wikipage.content').add((element: JQuery) => {
		if (element.attr('id') === 'mw-content-text') {
			markUG()
			return
		}
		if (element.hasClass('mw-changeslist')) markUG()
	})
})

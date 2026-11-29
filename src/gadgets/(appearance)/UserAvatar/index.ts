/**
 * 进入代码仓库前的贡献者见 https://voca.wiki/MediaWiki:Gadget-UserAvatar.js?action=history
 */

function addUserAvatars(root: ParentNode = document): void {
	$(root)
		.find('.mw-userlink:not(.user-avatar-added)')
		.addBack('.mw-userlink:not(.user-avatar-added)')
		.each((_, element) => {
			const $link = $(element)
			const username = encodeURIComponent($link.text())
			const avatarUrl = `https://voca.wiki/extensions/Avatar/avatar.php?user=${username}`

			const $image = $('<img>', {
				src: avatarUrl,
				class: 'userlink-avatar-small',
			}).on('error', function () {
				$(this).closest('.userlink-avatar').remove()
			})

			const $wrapper = $('<span>', { class: 'userlink-avatar' }).append($image)
			$link.prepend($wrapper).addClass('user-avatar-added')
		})
}

$(() => {
	addUserAvatars()
})

const observer = new MutationObserver((mutations) => {
	for (const mutation of mutations) {
		for (const node of mutation.addedNodes) {
			if (node.nodeType === Node.ELEMENT_NODE) {
				addUserAvatars(node as Element)
			}
		}
	}
})
observer.observe(document.body, { childList: true, subtree: true })

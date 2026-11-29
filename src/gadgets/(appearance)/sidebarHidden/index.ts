/**
 * 进入代码仓库前的贡献者见 https://voca.wiki/MediaWiki:Gadget-sidebarHidden.js?action=history
 */

const generateImageObject = (svg: string): string =>
	URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))

$(() => {
	if (
		mw.config.get('skin') !== 'vector' ||
		mw.config.get('wgCanonicalSpecialPageName') === 'Blankpage' ||
		getComputedStyle(document.body).direction !== 'ltr'
	) {
		return
	}

	const storage = new LocalObjectStorage<boolean>('AnnTools-SidebarHidden')
	let hidden = storage.getItem('hidden')
	const arrowRightSvg = generateImageObject(
		'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><polygon fill="#2196F3" points="17.1,5 14,8.1 29.9,24 14,39.9 17.1,43 36,24"/></svg>',
	)
	const arrowLeftSvg = generateImageObject(
		'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><polygon fill="#2196F3" points="30.9,43 34,39.9 18.1,24 34,8.1 30.9,5 12,24"/></svg>',
	)
	const $body = $(document.body)
	$(document.documentElement).addClass('sidebarHiddenOn')
	const $mwNavigation = $('#mw-navigation')
	const $mwWikiLogo = $('.mw-wiki-logo')
	const $logoLink = $mwWikiLogo.clone(false)
	const $arrow = $('<span>').attr('id', 'sidebarHidden-arrow')
	const $arrowLeft = $('<img>').attr({
		id: 'sidebarHidden-arrow-left',
		src: arrowLeftSvg,
	})
	const $arrowRight = $('<img>').attr({
		id: 'sidebarHidden-arrow-right',
		src: arrowRightSvg,
	})
	$arrow.append($arrowLeft).append($arrowRight)
	$logoLink.empty().removeAttr('class').attr('id', 'sidebarHidden-logo-link')

	const hide = (): void => {
		hidden = true
		$body.addClass('sidebarHidden')
		storage.setItem('hidden', hidden)
	}
	const show = (): void => {
		hidden = false
		$body.removeClass('sidebarHidden')
		storage.setItem('hidden', hidden)
	}

	$mwNavigation.append($arrow).append($logoLink)
	if (hidden) {
		hide()
	}
	$arrow.on('click', () => {
		;(hidden ? show : hide)()
	})
})

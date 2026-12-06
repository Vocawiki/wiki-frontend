const EDIT_BUTTON_ID = 'Wikiplus-Edit-TopBtn'

void (async () => {
	// @ts-expect-error: 作者未声明类型
	await import('wikiplus-core')

	if (!document.querySelector('#ca-edit')) {
		return
	}
	let wikiplusEditTopBtn = document.getElementById(EDIT_BUTTON_ID)
	while (!wikiplusEditTopBtn) {
		// oxlint-disable-next-line no-await-in-loop
		await new Promise((resolve) => setTimeout(resolve, 300))
		wikiplusEditTopBtn = document.getElementById(EDIT_BUTTON_ID)
	}
	$('.page-tool-link#ca-wikiplus').insertAfter($('.page-tool-link#ca-edit'))
})()

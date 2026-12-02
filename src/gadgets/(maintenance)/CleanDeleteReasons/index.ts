/**
 * 进入代码仓库前的贡献者见 https://voca.wiki/MediaWiki:Gadget-CleanDeleteReasons.js?action=history
 */

void (async () => {
	await $.ready
	const wpReason = document.getElementsByName('wpReason')[0] as HTMLInputElement | undefined
	if (!wpReason) {
		return
	}
	const api = new mw.Api()
	if (
		/(?:^内容|內容|被清空前|页面为空|頁面為空|page was empty|content was|content before blanking was)/iu.test(
			wpReason.value,
		)
	) {
		wpReason.value = ''
	}
	const result = (await api.post({
		action: 'parse',
		pageid: mw.config.get('wgArticleId'),
		prop: 'text',
		format: 'json',
		formatversion: 2,
	})) as { parse?: { text?: string } }
	const html = result.parse?.text || null
	if (!html) {
		return
	}
	const root = new DOMParser().parseFromString(html, 'text/html')
	const reason = root.querySelector<HTMLElement>('.mw-parser-output > .infoBox.regToDel #reason')
	const actor = root.querySelector<HTMLElement>('.mw-parser-output > .infoBox.regToDel #actor a')
	if (reason && actor) {
		// oxlint-disable-next-line unicorn/prefer-dom-node-text-content -- innerText 会按渲染结果折叠空白，与页面上看到的文字一致
		const actorName = actor.innerText
		// oxlint-disable-next-line unicorn/prefer-dom-node-text-content -- 同上
		const reasonText = reason.innerText
		wpReason.value = `[[User_talk:${actorName}|${actorName}]]的挂删理由：''${reasonText}''`
	}
})()

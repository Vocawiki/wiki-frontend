/**
 * 进入代码仓库前的贡献者见 https://voca.wiki/MediaWiki:Gadget-editCount.js?action=history
 */

$(() => {
	mw.loader.addStyleTag(`#pt-mycontris > a::after {
		content: "(${mw.config.get('wgUserEditCount')})";
		margin-left: .1em;
	}`)
})

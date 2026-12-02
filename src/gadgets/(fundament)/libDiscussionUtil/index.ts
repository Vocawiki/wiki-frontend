/**
 * 进入代码仓库前的贡献者见 https://voca.wiki/MediaWiki:Gadget-libDiscussionUtil.js?action=history
 */

const HEADER_SELECTOR = [
	'#mw-content-text > .mw-parser-output > h2',
	'#mw-content-text > .mw-parser-output > .discussionContainer > h2',
	'#mw-content-text > .mw-parser-output > .mw-heading2',
].join(', ')

window.libDiscussionUtil = {
	getDiscussionHeader: (filterClasses = []) =>
		[...document.querySelectorAll<HTMLElement>(HEADER_SELECTOR)]
			.map((element): DiscussionHeader | null => {
				const $self = $(element)
				const $content = $self.nextUntil('h2, .mw-heading2').not('h2, .mw-heading2')
				if (filterClasses.some((filterClass) => $content.hasClass(filterClass))) {
					return null
				}
				const sectionTitle = $self.find('.mw-headline, h2[data-mw-thread-id]').attr('id')
				return { self: $self, sectionTitle }
			})
			.filter((header) => header !== null),
}

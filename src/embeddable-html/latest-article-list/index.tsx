import { createRoot } from 'react-dom/client'

import type { ResourceLoaderQueue } from '~/@types/rlq'

import { LatestArticleList } from './page-list'
import type { PageInfoBase } from './types'

;(window.RLQ ??= [] as unknown as ResourceLoaderQueue).push(['mediawiki.api', () => replaceDom()])

function replaceDom() {
	const rawLinks = getRawLinks()
	if (rawLinks.length === 0) return

	const rootElem = document.getElementById('latest-article-list')
	if (!rootElem) {
		console.error('未找到ID为`latest-article-list`的元素')
		return
	}
	const root = createRoot(rootElem)
	root.render(<LatestArticleList pages={rawLinks} />)
}

function getRawLinks(): PageInfoBase[] {
	const rawLinks: PageInfoBase[] = Array.from(
		document.querySelectorAll<HTMLAnchorElement>('#latest-article-list li a'),
		(anchor): PageInfoBase => {
			// 使用`.getAttribute(href)`而不是`.href`以获取不带origin的URL
			const href = anchor.getAttribute('href')!
			const title = decodeURIComponent(href.slice(1)).replaceAll('_', ' ')

			return {
				title,
				displayTitle: anchor.title,
				href,
			}
		},
	)
	return rawLinks
}

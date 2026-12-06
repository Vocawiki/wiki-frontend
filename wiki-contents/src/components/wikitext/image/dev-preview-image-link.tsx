'use client'

import { normalizeWikiTitleForURL, withBaseURL } from '@vocawiki/wiki'
import type { ReactNode } from 'react'

export function DevPreviewImageLink({
	fileName,
	children,
}: {
	fileName: string
	children?: ReactNode
}) {
	const normalizedTitle = `File:${normalizeWikiTitleForURL(fileName)}`
	return (
		<a
			href={withBaseURL(`/${normalizedTitle}`)}
			onClick={(e) => {
				e.preventDefault()
				location.hash = `#/media/${normalizedTitle}`
			}}
			className="mw-file-description"
		>
			{children}
		</a>
	)
}

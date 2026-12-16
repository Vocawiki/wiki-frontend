import { sift } from 'radashi'

import { WikiImageServerOnly } from '../../wiki-image/server'
import { DevPreviewImageLink } from './dev-preview-image-link'
import type { WikitextImageProps } from '.'

export function WikitextImageDevPreview({
	file,
	width,
	height,
	link,
	alt,
	className,
}: WikitextImageProps) {
	const img = (
		<WikiImageServerOnly
			alt={alt}
			file={file}
			width={width}
			height={height}
			className="mw-file-element"
		/>
	)
	let wrapper
	if (link === undefined) {
		wrapper = <DevPreviewImageLink fileName={file}>{img}</DevPreviewImageLink>
	} else if (link) {
		wrapper = (
			<a href={`/${link}`} className="mw-file-description">
				{img}
			</a>
		)
	} else {
		wrapper = <span>{img}</span>
	}

	const sizeIsUnset = width === undefined && height === undefined
	const classes = sift([sizeIsUnset && 'mw-default-size', className])

	return (
		// oxlint-disable-next-line react/no-unknown-property
		<span className={classes.length > 0 ? classes.join(' ') : undefined} typeof="mw:File">
			{wrapper}
		</span>
	)
}

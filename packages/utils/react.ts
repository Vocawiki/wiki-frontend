import { createElement, type CSSProperties } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const markupStart = '<div style="'
const markupEnd = '"></div>'
const markupSliceStart = markupStart.length
const markupSliceEnd = -markupEnd.length

export function cssPropertiesToString(properties: CSSProperties): string {
	// 刻意不使用JSX：本包不含JSX，以免使用方需要额外配置JSX的转换方式
	const markup = renderToStaticMarkup(createElement('div', { style: properties }))
	if (!(markup.startsWith(markupStart) && markup.endsWith(markupEnd))) {
		throw new Error(`不合预期的HTML：${markup}`)
	}
	return markup.slice(markupSliceStart, markupSliceEnd)
}

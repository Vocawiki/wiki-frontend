import * as z from 'zod'

import { escapeHtml } from '~/component/html'
import type { TrustedHtmlString } from '~/types'

import { defineComponent } from '../../component/define'

const STYLES = `<style>
.example-card {
	border: 1px solid var(--border-color-base, #a2a9b1);
	border-radius: 0.5rem;
	padding: 0.75rem 1rem;
	margin-block: 0.5rem;
}
.example-card.is-highlighted {
	border-color: var(--color-progressive, #36c);
}
.example-card__meta {
	color: var(--color-subtle, #54595d);
	font-size: 0.875rem;
}
</style>`

/**
 * 示例组件：把渲染、ETag、失效、开发预览这几条链路都走一遍。
 * 实现自己的组件后可以直接删掉这个目录，并从 `components/index.ts` 里移除。
 */
export const exampleCard = defineComponent({
	name: 'ExampleCard',
	description: '示例卡片，用于验证渲染服务与开发预览的链路',
	props: z.object({
		title: z.string().min(1).max(80).describe('标题'),
		body: z.string().max(500).default('').describe('正文'),
		count: z.number().int().min(0).max(999).default(0).describe('计数'),
		highlighted: z.boolean().default(false).describe('是否高亮'),
		tone: z.enum(['info', 'warning']).default('info').describe('色调'),
	}),
	render({ props, contentLanguage }) {
		const className = ['example-card', `example-card--${props.tone}`]
		if (props.highlighted) className.push('is-highlighted')

		return {
			head: STYLES as TrustedHtmlString,
			inPlace: `<article class="${className.join(' ')}" lang="${contentLanguage}">
				<h2>${escapeHtml(props.title)}</h2>
				${props.body ? `<p>${escapeHtml(props.body)}</p>` : ''}
				<p class="example-card__meta">计数：${props.count}</p>
			</article>` as TrustedHtmlString,
		}
	},
})

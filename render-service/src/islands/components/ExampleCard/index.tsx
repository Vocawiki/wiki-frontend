import type { InferIslandProps } from '../../define'
import type { IslandProps } from '../../types'
import { LikeButton } from './like-button'
import type propsDefinition from './props'

import './styles.css'
type Props = InferIslandProps<typeof propsDefinition> & IslandProps

// 服务端组件里用普通 `<style>`：它不会被React提升，留在容器内，随片段一起插入页面
const STYLES = `.example-card {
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
.example-card__footer {
	display: flex;
	align-items: center;
	gap: 0.5rem;
	font-size: 0.875rem;
	color: var(--color-subtle, #54595d);
}
.example-card__like {
	border: 1px solid var(--border-color-base, #a2a9b1);
	border-radius: 999px;
	padding: 0.125rem 0.75rem;
	background: transparent;
	color: inherit;
	font: inherit;
	cursor: pointer;
}
/* 注水前不可点，避免"看起来能点其实没反应" */
[data-rsc-id]:not([data-rsc-hydrated]) .example-card__like {
	pointer-events: none;
	opacity: 0.55;
}`

/**
 * 服务端组件：没有 "use client"，只在服务端渲染成HTML，不向浏览器发送组件代码。
 * 里面的 `<LikeButton />` 是客户端组件，注水后可点。
 */
export default function ExampleCard({ title, body, count, highlighted, tone, island }: Props) {
	const className = ['example-card', `example-card--${tone}`]
	if (highlighted) className.push('is-highlighted')

	return (
		<article className={className.join(' ')} lang={island.language}>
			<style>{STYLES}</style>
			<h2>{title}</h2>
			{body ? <p>{body}</p> : null}
			<p className="example-card__meta">计数：{count}</p>
			<footer className="example-card__footer">
				<span>下面这个按钮是客户端组件：</span>
				<LikeButton label="赞" />
			</footer>
		</article>
	)
}

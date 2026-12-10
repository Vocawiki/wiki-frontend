'use client'

import { useState } from 'react'

/**
 * 客户端组件：它的代码会被单独切成一个chunk，
 * 只通过client reference出现在Flight payload里，注水后可交互。
 */
export function LikeButton({ label = '赞' }: { label?: string }) {
	const [count, setCount] = useState(0)

	return (
		<button type="button" className="example-card__like" onClick={() => setCount(count + 1)}>
			{label} {count}
		</button>
	)
}

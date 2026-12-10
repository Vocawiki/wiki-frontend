// oxlint-disable no-underscore-dangle -- `__RSC_ISLANDS__` 是与页面约定好的全局名
import { createFromReadableStream } from '@vitejs/plugin-rsc/browser'
import { hydrateRoot } from 'react-dom/client'

/**
 * 客户端入口。
 *
 * 页面不是我们渲染的（MediaWiki、开发预览……），这里只做一件事：
 * 按页面尾部内联脚本注册的 `__RSC_ISLANDS__`，逐个接管 `[data-rsc-id]` 容器。
 */
type IslandPayload = readonly [
	id: string,
	/** 内联的Flight payload */
	payload: string,
]

interface IslandRegistry {
	push: (payload: IslandPayload) => void
}

declare global {
	var __RSC_ISLANDS__: IslandPayload[] | IslandRegistry | undefined
}

/**
 * 处理当前排队的岛。
 *
 * 静态页面（MediaWiki）只会在入口加载时走一次；
 * 开发预览会在换参数后重新插入片段并触发 `rsc:islands-updated`，因此要能重复执行。
 */
async function hydratePendingIslands(): Promise<void> {
	const islands = globalThis.__RSC_ISLANDS__
	if (!Array.isArray(islands)) return

	// 取走后清空，避免重复注水同一个容器
	globalThis.__RSC_ISLANDS__ = {
		push: (payload) => void hydrateIslands([payload]),
	} satisfies IslandRegistry

	await hydrateIslands(islands)
}

async function hydrateIslands(islands: IslandPayload[]): Promise<void> {
	const encoder = new TextEncoder()
	const containers = new Map<string, HTMLElement>()
	document
		.querySelectorAll<HTMLElement>('[data-rsc-id]:not([data-rsc-hydrated])')
		.forEach((elem) => containers.set(elem.dataset.rscId!, elem))

	const results = await Promise.allSettled(
		islands.map(async ([id, payload]) => {
			const container = containers.get(id)
			if (!container) {
				console.warn(`[rsc-island] 找不到容器：${id}`)
				return
			}

			const stream = new ReadableStream<Uint8Array>({
				start(controller) {
					controller.enqueue(encoder.encode(payload))
					controller.close()
				},
			})

			const data = await createFromReadableStream<{ root: React.ReactNode }>(stream)
			hydrateRoot(container, data.root)

			// 注水完成的标记：方便用CSS只在可交互后才显示某些元素，也方便调试
			container.dataset.rscHydrated = ''
		}),
	)

	for (const result of results) {
		if (result.status === 'rejected') {
			console.error('[rsc-island] 注水失败', result.reason)
		}
	}
}

document.addEventListener('rsc:islands-updated', () => {
	void hydratePendingIslands()
})

await hydratePendingIslands()

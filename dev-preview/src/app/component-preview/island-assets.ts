'use client'

import { useEffect } from 'react'

interface IslandAssetsProps {
	/** 岛的 head 片段：容器样式、客户端入口、资源预加载 */
	readonly head?: string
	/** 岛的 body 片段：内联 Flight payload */
	readonly body?: string
}

/**
 * 把岛的 head / body 片段真正插进当前文档。
 *
 * 不能用 `dangerouslySetInnerHTML`：`innerHTML` 插入的 `<script>` 不会执行，
 * 注水就永远不会开始。这里用 `<template>` 解析出节点，再逐个创建元素追加进去——
 * 用 `document.createElement('script')` 造出来的脚本是会执行的。
 *
 * 顺序很重要：payload（普通内联脚本，追加即执行）必须在客户端入口（`type="module"`，
 * 追加后是异步执行）之前跑完，所以模块脚本最后追加。
 */
export function IslandAssets({ head, body }: IslandAssetsProps) {
	useEffect(() => {
		const markup = `${head ?? ''}${body ?? ''}`
		if (markup === '') return

		const dispose = injectMarkup(markup)
		// 客户端入口可能已经加载过（预览里换参数重渲染时），通知它处理新 payload
		document.dispatchEvent(new Event('rsc:islands-updated'))

		return dispose
	}, [head, body])

	return null
}

function injectMarkup(markup: string): () => void {
	const template = document.createElement('template')
	template.innerHTML = markup

	const appended: Element[] = []
	const moduleScripts: HTMLScriptElement[] = []

	for (const node of template.content.childNodes) {
		if (node instanceof HTMLScriptElement) {
			const script = cloneScript(node)

			if (script.type === 'module') {
				moduleScripts.push(script)
				continue
			}

			// 普通脚本：追加即执行（payload 就在这里）
			document.body.append(script)
			appended.push(script)
			continue
		}

		if (!(node instanceof Element)) continue

		const target = node.matches('style, link, meta, title') ? document.head : document.body
		const clone = node.cloneNode(true)
		target.append(clone)
		appended.push(clone as Element)
	}

	// 模块脚本最后追加，保证 payload 已经注册
	for (const script of moduleScripts) {
		document.head.append(script)
		appended.push(script)
	}

	return () => {
		for (const element of appended) element.remove()
	}
}

/** 重建 script 元素：`cloneNode` 出来的脚本不会执行 */
function cloneScript(source: HTMLScriptElement): HTMLScriptElement {
	const script = document.createElement('script')

	for (const { name, value } of source.attributes) script.setAttribute(name, value)
	script.text = source.text

	return script
}

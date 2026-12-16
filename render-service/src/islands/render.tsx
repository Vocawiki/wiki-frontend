import { renderToReadableStream } from '@vitejs/plugin-rsc/rsc/server'
// oxlint-disable-next-line import/no-empty-named-blocks -- 内部是 `declare global`，提供 import.meta.viteRsc
import type {} from '@vitejs/plugin-rsc/types'
import pProps from 'p-props'
import type { ReactNode } from 'react'
import assetsManifest from 'virtual:vite-rsc/assets-manifest'

import type { TrustedHtmlString } from '../types'
import { resolveAssetUrl, resolveAssetUrlsInHtml } from './assets'
import { getIslandComponent, listIslandComponentNames } from './registry'
import type {
	IslandEnvironment,
	IslandRenderOptions,
	IslandRenderResult,
	IslandReport,
} from './types'

const { renderIslandHtml, renderToStaticMarkup } = await pProps({
	renderIslandHtml: import.meta.viteRsc
		// oxlint-disable-next-line typescript/consistent-type-imports
		.import<typeof import('../framework/entry.ssr')>('../framework/entry.ssr', {
			environment: 'ssr',
		})
		.then((m) => m.renderIslandHtml),
	// Error: react-dom/server is not supported in React Server Components.
	// https://github.com/vercel/next.js/issues/43810 TODO: 上游bug修复后改为正常导入
	renderToStaticMarkup: import.meta.viteRsc
		// oxlint-disable-next-line typescript/consistent-type-imports
		.import<typeof import('react-dom/server')>('react-dom/server', { environment: 'ssr' })
		.then((m) => m.renderToStaticMarkup),
})

class UnknownIslandError extends Error {
	override readonly name = 'UnknownIslandError'

	readonly available: readonly string[]

	constructor(component: string, available: readonly string[]) {
		super(`未知岛“${component}”（可用：${available.join('、') || '无'}）`)
		this.available = available
	}
}

function createEnvironment(language: string, report: IslandReport): IslandEnvironment {
	const warn: IslandEnvironment['warn'] = (message) => {
		report.warning.push(message)
	}

	const associate: IslandEnvironment['associate'] = (associations) => {
		for (const key of [
			'linkedPages',
			'externalLinks',
			'categories',
			'usedFiles',
		] as const satisfies (keyof IslandReport['associations'])[]) {
			const values = associations[key]
			if (!values) continue

			for (const value of values) {
				report.associations[key].add(value)
			}
		}
	}

	return { language, warn, associate }
}

function createEmptyReport(): IslandReport {
	return {
		warning: [],
		associations: {
			linkedPages: new Set(),
			externalLinks: new Set(),
			categories: new Set(),
			usedFiles: new Set(),
		},
	}
}

/**
 * 渲染一个岛：组件 + props → 三段可直接插进别人页面的HTML。
 *
 * 1. RSC序列化：React VDOM → Flight stream（只渲染这一个岛）
 * 2. tee一份给SSR渲染成HTML字符串，另一份留给浏览器注水
 * 3. React把client reference的`<link rel="modulepreload">`写在片段最前面，
 *    留在容器里会让注水时服务端树比客户端树多出节点（Hydration failed），所以提到head里
 */
export async function renderIsland(options: IslandRenderOptions): Promise<IslandRenderResult> {
	const Component = getIslandComponent(options.component)
	if (!Component) throw new UnknownIslandError(options.component, listIslandComponentNames())

	const report = createEmptyReport()
	const island = createEnvironment(options.contentLanguage, report)

	const rscStream = renderToReadableStream<{ root: ReactNode }>({
		root: <Component {...options.props} island={island} />,
	})

	const [ssrStream, payloadStream] = rscStream.tee()

	const innerHtml = await renderIslandHtml(ssrStream)
	// Flight payload 原样内联给浏览器，注水时用它还原组件树
	const payload = await new Response(payloadStream).text()

	const { html, links } = splitHoistedLinks(innerHtml)

	return {
		id: options.id,
		head: buildHead(links) as TrustedHtmlString,
		html: `<div data-rsc-id="${options.id}">${html}</div>` as TrustedHtmlString,
		bodyEnd: buildBodyEnd(options.id, payload) as TrustedHtmlString,
		report,
	}
}

/** 把片段开头的 `<link>` 摘出来（React提升的资源总是先于组件标记输出） */
function splitHoistedLinks(html: string): { html: string; links: string } {
	const match = /^(?:\s*<link\b[^>]*>)+/u.exec(html)
	if (!match) return { html, links: '' }

	return { html: html.slice(match[0].length), links: match[0].trim() }
}

/**
 * head片段与具体岛无关，因此同一页插入多份是安全的：
 * ESM脚本按URL去重、样式表按href去重。
 */
function buildHead(hoistedLinks: string): string {
	const entryUrl = assetsManifest.clientEntryUrl
	// dev下清单里只有入口URL，CSS由Vite注入，无需link
	const deps = assetsManifest.clientEntryDeps ?? { js: [], css: [] }
	// React提升过来的链接也要补origin，否则会指到宿主页面自己的站点
	const links = resolveAssetUrlsInHtml(hoistedLinks)

	const seen = new Set<string>()
	for (const [, href] of links.matchAll(/href="([^"]+)"/gu)) {
		if (href) seen.add(href)
	}

	return (
		links +
		renderToStaticMarkup(
			<>
				{deps.js.map((dependency) => {
					const url = resolveAssetUrl(dependency)
					if (url === entryUrl || seen.has(url)) return null
					seen.add(url)
					return <link key={url} rel="modulepreload" href={url} />
				})}
				{deps.css.map((dependency) => {
					const url = resolveAssetUrl(dependency)
					if (seen.has(url)) return
					seen.add(url)
					return <link key={url} rel="stylesheet" href={url} />
				})}
				{entryUrl && <script type="module" src={resolveAssetUrl(entryUrl)} />}
			</>,
		)
	)
}

function buildBodyEnd(id: string, payload: string): string {
	// 将字符串转为`...`字面量。
	// <script></script>内容的限制：
	// https://html.spec.whatwg.org/multipage/scripting.html#restrictions-for-contents-of-script-elements
	const payloadLiteralContent = payload
		.replaceAll(/\\|`|\$(?=\{)|(?<=<)\/(?=script)|(?<=<)!(?=--)/giu, '\\$0')
		.replaceAll('\u2028', '\\u2028')
		.replaceAll('\u2029', '\\u2029')
	const arrayLiteral = `[${JSON.stringify(id)},\`${payloadLiteralContent}\`]`

	return `<script>(globalThis.__RSC_ISLANDS__||=[]).push([${arrayLiteral}])</script>`
}

import { createFromReadableStream } from '@vitejs/plugin-rsc/ssr'
import React from 'react'
import { renderToReadableStream } from 'react-dom/server'

// 供 rsc 环境的 render.tsx 通过跨环境 import 使用：
// 直接 import('react-dom/server') 会被解析成 react-server 条件的抛错实现
export { renderToStaticMarkup } from 'react-dom/server'

/**
 * 单岛渲染：把Flight stream渲染成一段HTML片段，而不是整页文档。
 * 返回字符串是因为调用方要把片段嵌进别人生成的页面里，无法流式拼接。
 *
 * 不传 `bootstrapScriptContent`：注水由外层页面的客户端入口负责（见 `entry.browser.tsx`）。
 */
export async function renderIslandHtml(rscStream: ReadableStream<Uint8Array>): Promise<string> {
	// 反序列化要在ReactDOMServer上下文里启动，preinit/preload才能被React收集进输出流

	// During SSR, the plugin emits client references' `<link rel="modulepreload">` and stylesheets through
	// `ReactDOM.preloadModule` and `ReactDOM.preinit` while the RSC stream is decoded. React attaches those hints to the
	// SSR render only when decoding runs inside it. If createFromReadableStream is awaited before renderToReadableStream,
	// React drops them, along with any nonce from setResourceOptionsCallback. Start decoding lazily from the root
	// component instead:
	let payload: Promise<{ root: React.ReactNode }> | undefined

	function IslandRoot() {
		payload ??= createFromReadableStream<{ root: React.ReactNode }>(rscStream)

		return React.use(payload).root
	}

	const htmlStream = await renderToReadableStream(<IslandRoot />)

	// 以上就是为什么不直接：
	// const root = await createFromReadableStream(rscStream)
	// const htmlStream = renderToReadableStream(root)

	return new Response(htmlStream).text()
}

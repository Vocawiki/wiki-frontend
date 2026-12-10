/**
 * 岛片段里的资源地址。
 *
 * 构建产物里的地址是站点根相对的（`/assets/index-xxx.js`）：同源反代到本服务时最省事。
 * 但片段会被插到**别的源**的页面（vocawiki、开发预览）上，相对路径会指到那个页面自己的站点，
 * 所以需要 `ASSETS_ORIGIN` 补成绝对地址：
 *
 * - 同源反代：留空
 * - 跨源直连：`ASSETS_ORIGIN=https://rsc.example.com`
 * - 本地开发：默认 `http://localhost:<PORT>`（别的源也能取到dev资源）
 */
let assetsOrigin = ''

export function setAssetsOrigin(origin: string | undefined): void {
	assetsOrigin = origin ? origin.replace(/\/+$/u, '') : ''
}

/** 给根相对地址补上origin；已经是绝对地址的保持不变 */
export function resolveAssetUrl(url: string): string {
	if (assetsOrigin === '' || !url.startsWith('/')) return url

	return `${assetsOrigin}${url}`
}

/** 把一段HTML里的根相对 `href`/`src` 补成绝对地址 */
export function resolveAssetUrlsInHtml(html: string): string {
	if (assetsOrigin === '') return html

	return html.replaceAll(/(?<=(?:href|src)=")(\/[^"]*)(?=")/gu, (_match, url: string) =>
		resolveAssetUrl(url),
	)
}

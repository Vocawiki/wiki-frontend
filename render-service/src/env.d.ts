/// <reference types="vite/client" />

// @vitejs/plugin-rsc 生成的资源清单虚拟模块。
// 构建时它会被改写成对 `dist/rsc/__vite_rsc_assets_manifest.js` 的相对 import，
// dev 时由插件直接返回内存里的清单（字段比构建时少）。
declare module 'virtual:vite-rsc/assets-manifest' {
	interface AssetDeps {
		js: string[]
		css: string[]
	}
	interface AssetsManifest {
		clientEntryUrl?: string
		clientEntryDeps?: AssetDeps
		clientReferenceDeps: Record<string, AssetDeps>
		serverResources: Record<string, AssetDeps>
	}
	const manifest: AssetsManifest
	export default manifest
}

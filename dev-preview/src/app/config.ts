/** 渲染服务地址，可在 `.env` 里用 `RENDER_SERVICE_URL` 覆盖 */
export const RENDER_SERVICE_URL = String(
	import.meta.env.RENDER_SERVICE_URL ?? 'http://127.0.0.1:3000',
)

export const RENDER_LANG_OPTIONS = ['zh-hans', 'zh-hant', 'zh-hk', 'en'] as const

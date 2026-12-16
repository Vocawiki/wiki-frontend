/** 协议版本（主版本.小版本），扩展与渲染服务都放在同名请求头/响应头里 */
export const PROTOCOL_VERSION = '1.0'

const [PROTOCOL_MAJOR_VERSION = PROTOCOL_VERSION] = PROTOCOL_VERSION.split('.')

/** 只有主版本相同才能通信，小版本不同不影响 */
export const PROTOCOL_MAJOR = PROTOCOL_MAJOR_VERSION

export const PROTOCOL_HEADER = 'X-Component-Protocol-Version'

/** MediaWiki扩展配置的URL应指向此处 */
export const RENDER_PATH = '/api/v0/render'

/** 组件清单，方便生成端（以及人）确认组件名有没有写错 */
export const COMPONENTS_PATH = '/api/v0/components'

export const HEALTH_PATH = '/healthz'

/** 一次请求最多接受的组件数，防止单个页面的异常请求打爆服务 */
export const MAX_COMPONENTS_PER_REQUEST = 500

/** 组件名的最长字节数，与MediaWiki扩展的限制一致 */
export const MAX_COMPONENT_NAME_BYTES = 255

/**
 * 注册表接受的组件名长度。
 * etag形如 `{组件名}:sha256:{43字符的Base64URL}`，MediaWiki只接受255字节以内的etag，
 * 所以组件名最多 255 - 8 - 43 = 204 字节。多留一点余量取200。
 */
export const MAX_REGISTERED_COMPONENT_NAME_BYTES = 200

/**
 * 判断请求头里的协议版本是否兼容。
 * 缺失、格式错误或主版本不同都视为不兼容。
 */
export function isSupportedProtocolVersion(value: string | null | undefined): boolean {
	if (value === null || value === undefined) return false
	const [major] = value.split('.')
	return major === PROTOCOL_MAJOR
}

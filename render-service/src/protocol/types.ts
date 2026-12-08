import type { TrustedHtmlString } from '~/types'

import type { ComponentAssociations } from '../component/define'

/** 组件输出的三个插入位置，缺省或空字符串表示该位置不插入任何东西 */
export interface ComponentContent {
	inPlace?: TrustedHtmlString
	head?: TrustedHtmlString
	body?: TrustedHtmlString
}

interface ComponentMetrics {
	/** 渲染耗时（毫秒），会进入页面的NewPP报告 */
	timeCostMs: number
}

/** 响应数组中的一个元素，与请求里的 `id` 一一对应 */
export interface ComponentResult {
	id: string
	/** `{组件名}:sha256:{Base64URL}` */
	etag: string
	success: boolean
	content: ComponentContent
	/** 只在编辑预览里显示给编辑者的纯文本提示 */
	warning?: string
	associations?: ComponentAssociations
	metrics?: ComponentMetrics
}

/** 非200响应的错误体，扩展不会读取，仅方便人工排查 */
export interface ErrorResponse {
	error: string
	details?: readonly string[]
}

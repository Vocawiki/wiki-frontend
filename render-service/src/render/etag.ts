import { hash } from 'ohash'

import type { RenderOutput } from '../component/define'

/**
 * props的object hash，用作Redis key的一部分。
 *
 * 除了props本身，还把 `contentLanguage` 算进去：同一个组件在不同语言下可能是不同的HTML，
 * 只按props哈希会让两种语言互相覆盖对方的etag，失效时就找不到正确的那个。
 * `ohash` 的序列化对key顺序不敏感，同一份props的哈希稳定。
 */
export function hashProps(contentLanguage: string, props: Record<string, unknown>): string {
	return hash({ contentLanguage, props })
}

/**
 * 渲染结果字符串：三个位置按固定顺序拼接。
 * 扩展会分别插入三个位置，任一处变化都应产生新etag。
 */
export function renderFingerprint(output: RenderOutput): string {
	return [output.inPlace ?? '', output.head ?? '', output.body ?? ''].join('\u0000')
}

/** `{组件名}:sha256:{渲染结果的SHA-256，Base64URL}` */
export function computeEtag(componentName: string, output: RenderOutput): string {
	return `${componentName}:sha256:${hash(renderFingerprint(output))}`
}

export function buildEtagKey(keyPrefix: string, componentName: string, propsHash: string): string {
	return `${keyPrefix}:etag:${componentName}:${propsHash}`
}

export function buildVersionKey(keyPrefix: string): string {
	return `${keyPrefix}:version`
}

const GLOB_SPECIAL_CHARS = /[*?[\]\\]/gu

/** 转义Redis SCAN的MATCH模式里的通配符，组件名虽然已受限，仍避免依赖这一点 */
function escapeGlob(value: string): string {
	return value.replaceAll(GLOB_SPECIAL_CHARS, (char) => `\\${char}`)
}

/** 某个组件全部etag的扫描模式 */
export function buildComponentEtagPattern(keyPrefix: string, componentName: string): string {
	return `${keyPrefix}:etag:${escapeGlob(componentName)}:*`
}

/** 所有组件全部etag的扫描模式 */
export function buildAllEtagPattern(keyPrefix: string): string {
	return `${keyPrefix}:etag:*`
}

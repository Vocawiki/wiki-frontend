import assert from 'node:assert/strict'

/**
 * 发布标签的格式：`v<年>.<月日>.<时分>`（24小时制，月日与时分都是两位补零），
 * 例如`v2026.1213.1400`是2026年12月13日14:00。
 *
 * 不用语义化版本：这里的版本只用来标识"哪一次发布"，时间戳天然单调递增、好排序，
 * 也不用每次纠结这次改动算patch还是minor。
 */
const releaseTagPattern = /^v\d{4}\.\d{4}\.\d{4}$/u

/** 校验发布标签，格式不对直接抛错 */
export function assertReleaseTag(tag: string): void {
	assert(releaseTagPattern.test(tag), `发布标签应形如v2026.1213.1400，收到：${tag}`)
}

/** 镜像等处使用的版本号，即去掉`v`的标签 */
export function toReleaseVersion(tag: string): string {
	assertReleaseTag(tag)
	return tag.slice(1)
}

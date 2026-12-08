import type { Logger } from '../logging'
import type { EtagStore } from '../store/etag-store'
import type { Invalidator } from '../wiki/invalidate'

export type VersionReconcileOutcome = 'initialized' | 'unchanged' | 'invalidated' | 'skipped'

export interface VersionGuardOptions {
	readonly store: EtagStore
	readonly invalidator: Invalidator
	/** 本服务的版本 */
	readonly version: string
	readonly log: Logger
}

/**
 * 启动时比对Redis里记录的版本。
 *
 * 版本变了意味着服务本身变了（代码、模板、样式），此前发给wiki的HTML都可能已经过期，
 * 而etag是按渲染结果算的，只有重新渲染才知道新etag。所以这里让MediaWiki把所有etag作废：
 * - 用 `stale` 模式：只标记页面过期，等读者访问时才重渲染，不给冷门页面白烧CPU；
 * - 再清掉Redis里的etag记录：旧的etag已经没有意义，留着只会让按前缀失效的行为变得难以预料。
 *
 * 首次启动（Redis里没有版本）不算"变了"，否则每建一个新Redis都会把全站点一遍。
 */
export async function reconcileVersion(
	options: VersionGuardOptions,
): Promise<VersionReconcileOutcome> {
	const { store, invalidator, version, log } = options

	const storedVersion = await store.getVersion()

	if (storedVersion === version) {
		log.info(`版本未变化（${version}），etag保持有效`)

		return 'unchanged'
	}

	if (storedVersion === null) {
		log.info(`首次记录服务版本：${version}，不触发失效`)
		await store.setVersion(version)

		return 'initialized'
	}

	log.warn(`服务版本变化：${storedVersion} → ${version}，将通知MediaWiki所有etag失效`)

	if (!invalidator.enabled) {
		log.error('未配置失效端点，无法通知MediaWiki，etag保持不变；配置后重启即可补上')
		return 'skipped'
	}

	try {
		await invalidator.invalidate({ all: true }, 'stale')
	} catch (error) {
		// 通知失败时保留旧版本与旧etag：下次启动会再试一次，期间wiki仍按旧etag工作
		log.error('通知MediaWiki失效失败，保留Redis中的旧版本与etag以便下次重试', error)
		return 'skipped'
	}

	await store.clearAllEtags()
	await store.setVersion(version)
	log.info(`版本已更新为${version}，旧etag已清除`)

	return 'invalidated'
}

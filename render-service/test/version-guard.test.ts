import { describe, expect, it, vi } from 'vitest'

import { reconcileVersion } from '../src/lifecycle/version-guard'
import type {
	InvalidateMode,
	InvalidateResult,
	InvalidateScope,
	Invalidator,
} from '../src/wiki/invalidate'
import { createFakeEtagStore, silentLog } from './helpers'

function createFakeInvalidator(options: { enabled?: boolean; fail?: Error } = {}) {
	const calls: { scope: InvalidateScope; mode: InvalidateMode }[] = []

	const invalidator: Invalidator = {
		enabled: options.enabled ?? true,

		invalidate: async (scope, mode) => {
			calls.push({ scope, mode })
			if (options.fail) throw options.fail

			const result: InvalidateResult = {
				etags: 0,
				prefix: null,
				all: scope.all === true,
				pages: 10,
				queued: 10,
				mode,
			}

			return result
		},
	}

	return { invalidator, calls }
}

describe('reconcileVersion', () => {
	it('首次启动只记录版本，不触发失效', async () => {
		const store = createFakeEtagStore()
		const { invalidator, calls } = createFakeInvalidator()

		const outcome = await reconcileVersion({ store, invalidator, version: '1.0.0', log: silentLog })

		expect(outcome).toBe('initialized')
		expect(calls).toHaveLength(0)
		expect(store.versionHistory).toEqual(['1.0.0'])
	})

	it('版本相同时什么也不做', async () => {
		const store = createFakeEtagStore({ version: '1.0.0' })
		store.etags.set('A:hash', { componentName: 'A', propsHash: 'hash', etag: 'A:sha256:x' })
		const { invalidator, calls } = createFakeInvalidator()

		const outcome = await reconcileVersion({ store, invalidator, version: '1.0.0', log: silentLog })

		expect(outcome).toBe('unchanged')
		expect(calls).toHaveLength(0)
		expect(store.etags.size).toBe(1)
	})

	it('版本变化时用stale模式作废全部etag，再清空Redis并更新版本', async () => {
		const store = createFakeEtagStore({ version: '0.9.0' })
		store.etags.set('A:hash', { componentName: 'A', propsHash: 'hash', etag: 'A:sha256:x' })
		const { invalidator, calls } = createFakeInvalidator()

		const outcome = await reconcileVersion({ store, invalidator, version: '1.0.0', log: silentLog })

		expect(outcome).toBe('invalidated')
		expect(calls).toEqual([{ scope: { all: true }, mode: 'stale' }])
		expect(store.etags.size).toBe(0)
		expect(store.versionHistory).toEqual(['1.0.0'])
	})

	it('通知失败时不清空etag、不更新版本，留给下次启动重试', async () => {
		const store = createFakeEtagStore({ version: '0.9.0' })
		store.etags.set('A:hash', { componentName: 'A', propsHash: 'hash', etag: 'A:sha256:x' })
		const { invalidator } = createFakeInvalidator({ fail: new Error('网络不通') })

		const outcome = await reconcileVersion({ store, invalidator, version: '1.0.0', log: silentLog })

		expect(outcome).toBe('skipped')
		expect(store.etags.size).toBe(1)
		expect(store.versionHistory).toEqual([])
	})

	it('未配置失效端点时不作废（否则wiki不会重渲染）', async () => {
		const store = createFakeEtagStore({ version: '0.9.0' })
		store.etags.set('A:hash', { componentName: 'A', propsHash: 'hash', etag: 'A:sha256:x' })
		const { invalidator } = createFakeInvalidator({ enabled: false })

		const outcome = await reconcileVersion({ store, invalidator, version: '1.0.0', log: silentLog })

		expect(outcome).toBe('skipped')
		expect(store.etags.size).toBe(1)
		expect(store.versionHistory).toEqual([])
	})

	it('Redis读失败时抛出，由调用方记录后继续启动', async () => {
		const store = createFakeEtagStore()
		store.failEverything = new Error('Redis挂了')
		const { invalidator } = createFakeInvalidator()

		await expect(
			reconcileVersion({ store, invalidator, version: '1.0.0', log: silentLog }),
		).rejects.toThrow('Redis挂了')

		vi.restoreAllMocks()
	})
})

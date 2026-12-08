import { treaty } from '@elysia/eden'

import type { RenderServiceApp } from './app'

/**
 * 渲染服务的Eden Treaty客户端。
 *
 * 放在本包里而不是让调用方自己 `treaty<App>()`：Elysia的类有私有字段，
 * 不同包各自解析到的elysia类型副本互不兼容，客户端类型必须在同一份类型里生成。
 * 这个模块只含客户端代码，可以安全地进入浏览器包。
 */
export function createRenderClient(url: string) {
	return treaty<RenderServiceApp>(url)
}

export type RenderClient = ReturnType<typeof createRenderClient>

import process from 'node:process'

import packageJson from '../package.json' with { type: 'json' }

/**
 * 渲染服务的版本。
 *
 * 优先取 `RENDER_SERVICE_VERSION`（Docker镜像构建时由tag注入），
 * 本地开发则退回 `package.json` 的版本。版本写进Redis，下次启动时比对：
 * 不一致说明服务变了，所有页面上的组件HTML都可能已经过期。
 */
export const SERVICE_VERSION: string = process.env.RENDER_SERVICE_VERSION ?? packageJson.version

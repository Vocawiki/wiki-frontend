/**
 * `dist/nondefault-content-models.json`的类型声明。
 *
 * 那份JSON是构建产物（构建前不存在），所以在`exports`里用`types`条件指向本文件，
 * 让`pnpm run checktype`不必先构建。内容是否合法由部署脚本用`contentModelSchema`校验。
 */
import type { ContentModel } from '@vocawiki/wiki/types'

declare const nondefaultContentModels: Record<string, ContentModel>
export default nondefaultContentModels

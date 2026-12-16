import { globby } from 'globby'

import { islandCatalog } from '@vocawiki/render-service'

interface PageBase {
	readonly fullPageName: string
	/** 模板的目录名，或组件名 */
	readonly name: string
	readonly description?: string
}

/** 开发预览里的一页：要么是一个模板，要么是渲染服务的一个组件 */
export interface TemplatePage extends PageBase {
	readonly kind: 'template'
}

interface ComponentPage extends PageBase {
	readonly kind: 'component'
}

export type PageToPreview = TemplatePage | ComponentPage

/** 组件预览的页面名用`Component:`前缀，和站内的命名空间写法保持一致 */
const COMPONENT_PAGE_PREFIX = 'Component:'

// 本命令（`pnpm run dev`）总是在本包目录下执行，故此处以它为准
const templateEntries = await globby('../wiki-contents/src/templates/*', {
	onlyDirectories: true,
	objectMode: true,
})

const templatePages: TemplatePage[] = templateEntries.map((entry) => ({
	fullPageName: `Template:${entry.name}`,
	kind: 'template',
	name: entry.name,
}))

const componentPages: ComponentPage[] = islandCatalog.list().map((component) => ({
	fullPageName: `${COMPONENT_PAGE_PREFIX}${component.name}`,
	kind: 'component',
	name: component.name,
	description: component.description,
}))

export const pages: ReadonlyMap<string, PageToPreview> = new Map(
	[...templatePages, ...componentPages].map((page) => [page.fullPageName, page]),
)

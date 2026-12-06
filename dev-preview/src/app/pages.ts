import { globby } from 'globby'

export interface PageToPreview {
	namespace: 'Template'
	pageName: string
	fullPageName: string
}

// 本命令（`pnpm run dev`）总是在本包目录下执行，故此处以它为准
const entries = await globby('../wiki-contents/src/templates/*', {
	onlyDirectories: true,
	objectMode: true,
})
const pageList = entries.map((entry): PageToPreview => {
	const namespace = 'Template'
	const pageName = entry.name
	return {
		namespace,
		pageName,
		fullPageName: `${namespace}:${pageName}`,
	}
})

export const pages = new Map<string, PageToPreview>(pageList.map((p) => [p.fullPageName, p]))

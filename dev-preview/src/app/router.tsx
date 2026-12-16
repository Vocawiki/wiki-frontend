import type { ComponentType } from 'react'
import type { IsEqual } from 'type-fest'

import type { Expect } from '@vocawiki/typing'
import { withBaseURL } from '@vocawiki/wiki'

import { ExternalLink } from '../../../wiki-contents/src/components/external-link'
import { BackButton } from './back-button'
import { ComponentPreview } from './component-preview'
import { RENDER_SERVICE_URL } from './config'
import { MainPage } from './main-page'
import { pages, type TemplatePage } from './pages'
import { SiteMain } from './site-main'

export async function Router({ url }: { url: URL }) {
	const pageName = decodeURIComponent(url.pathname.replace(/^\//u, ''))
	if (pageName === '') {
		return <MainPage />
	}

	const pageInfo = pages.get(pageName)
	if (!pageInfo) {
		return (
			<SiteMain title={pageName}>
				<p>不存在“{pageName}”。</p>
				<ul>
					<li>
						<BackButton linkLike>返回上一页</BackButton>
					</li>
					<li>
						查看
						<ExternalLink href={withBaseURL(`/${pageName}`)}>Vocawiki同名页面</ExternalLink>
					</li>
				</ul>
			</SiteMain>
		)
	}

	if (pageInfo.kind === 'component') {
		return (
			<SiteMain title={pageInfo.fullPageName} subtitle={<>渲染服务：{RENDER_SERVICE_URL}</>}>
				<ComponentPreview name={pageInfo.name} />
			</SiteMain>
		)
	}

	const Component = await getTemplateComponent(pageInfo)
	return (
		<SiteMain title={pageInfo.fullPageName}>
			<Component />
		</SiteMain>
	)
}

async function getTemplateComponent(page: TemplatePage) {
	type _Check = Expect<IsEqual<(typeof page)['kind'], 'template'>>

	const folder = 'templates'
	const module = (await import(`../../../wiki-contents/src/${folder}/${page.name}/index.tsx`)) as {
		default: unknown
	}
	const moduleDefault = module.default
	if (typeof moduleDefault !== 'function') {
		throw new TypeError(`${page.fullPageName}的默认导出不是组件`)
	}
	return moduleDefault as ComponentType
}

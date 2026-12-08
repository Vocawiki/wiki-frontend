import { pages } from './pages'
import { SiteMain } from './site-main'

export function MainPage() {
	return (
		<SiteMain title="开发预览主页" subtitle="选择要预览的页面">
			<h2>模板</h2>
			<ul>
				{[...pages.values()].flatMap(({ fullPageName, name, kind }) => {
					if (kind !== 'template') return []

					return [
						<li key={fullPageName}>
							<a href={`/${fullPageName}`}>{name}</a>
						</li>,
					]
				})}
			</ul>
			<h2>组件</h2>
			<ul>
				{[...pages.values()].flatMap(({ fullPageName, name, kind, description }) => {
					if (kind !== 'component') return []

					return [
						<li key={fullPageName}>
							<a href={`/${fullPageName}`}>{name}</a>
							{description ? <span>：{description}</span> : null}
						</li>,
					]
				})}
			</ul>
		</SiteMain>
	)
}

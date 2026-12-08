'use client'

import { ZodProvider } from '@autoform/zod'
import {
	components,
	createRenderClient,
	type ComponentResult,
	type RegisteredComponent,
} from '@vocawiki/render-service'
import { cn } from 'cn'
import { useState } from 'react'

import { AutoForm } from '../../components/autoform'
import { Caption } from '../../components/caption'
import { RENDER_SERVICE_URL } from '../config'
import { JsonPropsField } from './json-props-field'
import { LanguageField } from './language-field'

export function ComponentPreview({ name }: { name: string }) {
	const definition = components.find((component) => component.name === name)

	if (!definition) {
		return <p>渲染服务没有注册组件“{name}”。</p>
	}

	return <PreviewPanel definition={definition} />
}

function PreviewPanel({ definition }: { definition: RegisteredComponent }) {
	// 客户端由渲染服务包创建：Elysia的类型副本跨包不兼容，类型必须在它那边实例化
	const client = createRenderClient(RENDER_SERVICE_URL)
	// 表单控件只能给字符串，所以先把数字、日期换成coerce版本
	const schemaProvider = new ZodProvider(definition.props)

	const [language, setLanguage] = useState<string>('zh-hans')
	const [jsonText, setJsonText] = useState('{}')
	const [pending, setPending] = useState(false)
	const [error, setError] = useState<string | null>(null)
	const [raw, setRaw] = useState<string | null>(null)
	const [result, setResult] = useState<ComponentResult | null>(null)

	async function renderWith(props: Record<string, unknown>) {
		setPending(true)
		setError(null)

		try {
			const response = await client.api.v0.render.post(
				{
					contentLanguage: language,
					components: [{ id: 'c1', use: definition.name, props }],
				},
				{
					headers: { 'X-Component-Protocol-Version': '1.0' },
				},
			)

			setRaw(JSON.stringify(response.data ?? response.error, null, 2))

			if (response.status !== 200 || !Array.isArray(response.data)) {
				setResult(null)
				setError(`渲染服务返回 ${response.status}`)

				return
			}

			setResult(response.data[0] ?? null)
		} catch (error_) {
			setError(
				`请求失败：${error_ instanceof Error ? error_.message : String(error_)}。渲染服务是否在 ${RENDER_SERVICE_URL} 运行？`,
			)
		} finally {
			setPending(false)
		}
	}

	function renderJson() {
		let parsed: unknown
		try {
			parsed = JSON.parse(jsonText)
		} catch (error_) {
			setError(`JSON 解析失败：${error_ instanceof Error ? error_.message : String(error_)}`)

			return
		}

		if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
			setError('props 必须是一个 JSON 对象')

			return
		}

		void renderWith(parsed as Record<string, unknown>)
	}

	return (
		<div>
			<Caption>{definition.description ?? '（这个组件没有写 description）'}</Caption>

			<LanguageField value={language} onChange={setLanguage} />

			<h2>参数</h2>
			<AutoForm
				schema={schemaProvider}
				withSubmit
				onSubmit={(values) => renderWith(values as Record<string, unknown>)}
			/>

			<h3>按JSON填写</h3>
			<JsonPropsField value={jsonText} onChange={setJsonText} onSubmit={renderJson} />

			{pending ? <p>渲染中……</p> : null}
			{error ? <p className="af-error">{error}</p> : null}

			{result ? <RenderResult result={result} /> : null}

			{raw ? (
				<details className="af-output">
					<summary>原始响应</summary>
					<pre>{raw}</pre>
				</details>
			) : null}
		</div>
	)
}

function RenderResult({ result }: { result: ComponentResult }) {
	const { content } = result

	return (
		<section>
			<h2 className="flex items-center gap-2">
				渲染结果
				<div className="flex gap-1">
					<span
						className={cn(
							'block rounded-sm px-1.5 py-1.25 text-sm leading-none font-medium',
							result.success
								? 'bg-(--background-color-success-subtle) text-(--color-success)'
								: 'bg-(--background-color-error-subtle) text-(--color-error)',
						)}
					>
						{result.success ? '成功' : '失败'}
					</span>
					<span
						className={cn(
							'block rounded-sm bg-(--background-color-neutral-subtle) px-1.5 py-1.25 text-sm leading-none font-medium text-subtle',
						)}
					>
						{result.metrics?.timeCostMs ?? '未知'}&nbsp;ms
					</span>
				</div>
			</h2>

			<Caption>
				ETag：<code>{result.etag}</code>{' '}
			</Caption>
			{result.warning ? <Caption>给编辑者的提示：{result.warning}</Caption> : null}

			{/* 组件输出会被原样插入页面，开发预览里直接插入以看到真实效果 */}
			<div className="af-output" dangerouslySetInnerHTML={{ __html: content.inPlace ?? '' }} />

			{content.head && (
				<details className="af-output">
					<summary>head</summary>
					<pre className="tab-4">{content.head}</pre>
				</details>
			)}
			{content.body && (
				<details className="af-output">
					<summary>body</summary>
					<pre className="tab-4">{content.body}</pre>
				</details>
			)}

			{/* 把head/body也插进DOM，样式与脚本的效果才和站内一致 */}
			<div
				hidden
				dangerouslySetInnerHTML={{ __html: `${content.head ?? ''}${content.body ?? ''}` }}
			/>

			{result.associations ? (
				<details className="af-output">
					<summary>associations</summary>
					<pre className="tab-4">{JSON.stringify(result.associations, null, 2)}</pre>
				</details>
			) : null}
		</section>
	)
}

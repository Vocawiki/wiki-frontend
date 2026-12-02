import type { Promisable, UnknownRecord } from 'type-fest'

export type EmbeddableHtmlPlace = 'in-place' | 'head' | 'body'
export type EmbeddableHtmlScriptType = 'module' | 'module-inline' | 'classic-inline-no-import'

interface EmbeddableHtmlMetaBase {
	position: EmbeddableHtmlPlace
}

export interface EmbeddableHtmlMeta_StaticMarkup extends EmbeddableHtmlMetaBase {
	type: 'static-markup'
}

export interface EmbeddableHtmlMeta_Script extends EmbeddableHtmlMetaBase {
	type: 'script'
	scriptType: EmbeddableHtmlScriptType
}

export interface EmbeddableHtmlMeta_HTML extends EmbeddableHtmlMetaBase {
	type: 'html'
}

export type EmbeddableHtmlMeta =
	| EmbeddableHtmlMeta_StaticMarkup
	| EmbeddableHtmlMeta_Script
	| EmbeddableHtmlMeta_HTML

/**
 * 定义可嵌入HTML的元数据
 *
 * 等价于`{ ... } satisfies EmbeddableHtmlMeta`，但写起来更短，且能在`(meta).ts`中保持一致的写法。
 */
export function defineEmbeddableHtml(meta: EmbeddableHtmlMeta): EmbeddableHtmlMeta {
	return meta
}

export type CreateAssetUrl = (filePath: string) => Promise<string>
export interface GetStaticPropsContext {
	createAssetUrl: CreateAssetUrl
}
export type GetStaticProps<Props extends UnknownRecord> = (
	ctx: GetStaticPropsContext,
) => Promisable<{ props: Props }>
export type InferGetStaticPropsType<Getter extends GetStaticProps<UnknownRecord>> =
	Getter extends GetStaticProps<infer Props> ? Props : never

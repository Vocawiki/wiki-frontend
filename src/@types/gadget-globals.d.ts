/**
 * 由小工具挂载到全局的对象的类型声明。
 *
 * 这些对象由对应的小工具在运行时赋值到 `window`，无法通过模块导入获得类型，
 * 故在此统一声明，供其他小工具引用。
 */

type OouiDialogSize = 'small' | 'medium' | 'large' | 'larger'

interface OouiDialogOptions {
	/** 对话框尺寸，实际会被窗口宽度所限制 */
	size?: OouiDialogSize
	/** 允许使用全屏尺寸 */
	allowFullscreen?: boolean
	/** 仅`prompt`：是否要求输入非空内容 */
	required?: boolean
	/** 仅`prompt`：输入框配置 */
	textInput?: Record<string, unknown>
	title?: string
	[key: string]: unknown
}

declare const oouiDialog: {
	alert: (text: string | JQuery, options?: OouiDialogOptions) => Promise<undefined>
	confirm: (text: string | JQuery, options?: OouiDialogOptions) => Promise<boolean>
	prompt: (text: string | JQuery, options?: OouiDialogOptions) => Promise<string | null>
	sanitize: (text: string) => string
}

interface DiscussionHeader {
	self: JQuery<HTMLElement>
	sectionTitle: string | undefined
}

interface LibDiscussionUtil {
	/**
	 * 获取讨论页的所有二级标题
	 * @param filterClasses 若某段落的内容含有这些类名之一，则该段落被排除
	 */
	getDiscussionHeader: (filterClasses?: string[]) => DiscussionHeader[]
}

/**
 * `LocalObjectStorage`小工具提供的结构化数据保存库。
 *
 * 它把值按其类型编码后存入`localStorage`，读取时再解码，因此可以保存
 * `undefined`、`bigint`、`Date`、`Set`、`Map`、`RegExp`等`JSON`无法直接表示的值。
 */
declare class LocalObjectStorage<TValue = unknown> {
	/**
	 * @param prefix 键名前缀，用于隔离不同小工具的数据。不可含有`/`，也不可为`default`
	 */
	constructor(prefix?: string)
	readonly length: number
	getAllKeys(): string[]
	key(index: number): string | undefined
	getItem(key: string): TValue | undefined
	getItem<TFallback>(key: string, fallback: TFallback): TValue | TFallback
	setItem(key: string, value: TValue): void
	removeItem(key: string): void
	clear(): void
}

interface Window {
	libDiscussionUtil: LibDiscussionUtil
	oouiDialog: typeof oouiDialog
	LocalObjectStorage: typeof LocalObjectStorage
}

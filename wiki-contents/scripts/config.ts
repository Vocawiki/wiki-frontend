/** 本包在代码仓库中的目录，用于把包内路径转换为仓库内的路径 */
export const PACKAGE_DIR_IN_REPO = 'wiki-contents'

export const SOURCE_DIR = 'src'
export const SOURCE_DIR_EMBEDDABLE_HTML = `${SOURCE_DIR}/embeddable-html`
export const SOURCE_DIR_GADGETS = `${SOURCE_DIR}/gadgets`
export const SOURCE_DIR_TEMPLATES = `${SOURCE_DIR}/templates`
export const SOURCE_PATH_TAILWIND_THEME = `${SOURCE_DIR}/theme.css`

export const OUTPUT_DIR = 'dist'

export const PAGES_DIR_IN_OUTPUT_DIR = 'pages'
export const PAGES_DIR = `${OUTPUT_DIR}/${PAGES_DIR_IN_OUTPUT_DIR}`

export const ASSETS_DIR_IN_OUTPUT_DIR = 'assets'
export const ASSETS_DIR = `${OUTPUT_DIR}/${ASSETS_DIR_IN_OUTPUT_DIR}`

export const REFERENCED_FILES_PATH = `${OUTPUT_DIR}/referenced-files.json`
export const NONDEFAULT_CONTENT_MODELS_PATH = `${OUTPUT_DIR}/nondefault-content-models.json`

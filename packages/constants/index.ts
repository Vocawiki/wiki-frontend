export const REPO_NAME = 'wiki-frontend'
export const REPO_URL = `https://github.com/Vocawiki/${REPO_NAME}`
export const BRANCH_NAME = 'main'

const WIKI_ORIGIN = 'https://voca.wiki'
export const WIKI_API_URL = `${WIKI_ORIGIN}/api.php`

/** 静态资源的origin，用于取回线上仍在使用、但本次构建已不再产出的静态资源 */
export const ASSETS_ORIGIN = WIKI_ORIGIN
/** 静态资源在站点上的路径前缀。构建期生成的所有资源地址与此一致，部署到Worker时也用这个前缀 */
export const ASSETS_ROUTE_PATH = '/assets'

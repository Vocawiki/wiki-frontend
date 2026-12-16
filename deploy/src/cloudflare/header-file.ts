/**
 * 文档：
 * https://developers.cloudflare.com/workers/static-assets/headers/#custom-headers
 */

import { toBase64 } from '@vocawiki/utils/string'

const headerContent = `/*
	Access-Control-Allow-Origin: https://voca.wiki
	Access-Control-Max-Age: 86400
	Cache-Control: public, max-age=31536000, immutable
`

export const base64 = toBase64(headerContent)

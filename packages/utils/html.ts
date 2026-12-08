const ESCAPES: Record<string, string> = {
	'&': '&amp;',
	'<': '&lt;',
	'>': '&gt;',
	'"': '&quot;',
	"'": '&#39;',
}

/** 把任意文本转义为可安全放进HTML的文本节点/属性值 */
export function escapeHtml(value: string): string {
	return value.replaceAll(/[&<>"']/gu, (char) => ESCAPES[char]!)
}

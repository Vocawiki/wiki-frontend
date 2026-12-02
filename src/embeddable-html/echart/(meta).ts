import { defineEmbeddableHtml } from '@/tools/embeddable-html'

export default defineEmbeddableHtml({
	type: 'script',
	scriptType: 'module-inline',
	position: 'head',
})

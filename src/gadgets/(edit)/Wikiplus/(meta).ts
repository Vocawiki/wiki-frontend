import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	profile: {
		i18n: {
			zh: {
				hans: ['Wikiplus', '由[[zhmoe:User:妹空酱|妹空酱]]开发的快速编辑工具。'],
				hant: ['Wikiplus', '由[[zhmoe:User:妹空酱|妹空酱]]開發的快速編輯工具。'],
			},
		},
		hasExternalResource: true,
	},
	withResourceLoader: true,
	defaultEnabled: false,
	availableFor: { rights: ['edit'] },
	type: 'general',
})

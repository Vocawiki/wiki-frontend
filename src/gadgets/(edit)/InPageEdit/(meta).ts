import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	profile: {
		i18n: {
			zh: {
				hans: ['InPageEdit', '一款快速编辑工具'],
				hant: ['InPageEdit', '一款快速編輯工具'],
			},
		},
		hasExternalResource: true,
	},
	withResourceLoader: true,
	defaultEnabled: false,
})

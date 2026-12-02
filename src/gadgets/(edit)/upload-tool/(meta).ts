import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	profile: { i18n: { zh: ['新版文件上传界面（试用）', '遇到问题可于群内提出'] } },
	withResourceLoader: true,
	defaultEnabled: true,
	dependencies: ['ext.gadget.site-lib', 'mediawiki.util'],
	availableFor: { rights: ['upload'], namespaces: [-1] },
	type: 'general',
})

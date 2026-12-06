import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	profile: {
		i18n: {
			zh: {
				cn: ['标点挤压', '缩窄行首、行尾及连续全宽标点的宽度（需要浏览器及字体支持）'],
				tw: ['標點擠壓', '縮窄行首、行尾及連續全寬標點的寬度（需要瀏覽器及字型支援）'],
				hk: ['標點擠壓', '縮窄行首、行尾及連續全寬標點的寬度（需要瀏覽器及字體支持）'],
			},
		},
	},
	withResourceLoader: false,
	defaultEnabled: true,
	type: 'styles',
})

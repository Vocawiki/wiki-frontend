import type { GadgetMeta } from '@/tools/gadget'

export default {
	description: {
		zh: {
			cn: '标点挤压<sup>D</sup> <small>缩窄行首、行尾及连续全宽标点的宽度（需要浏览器及字体支持）</small>',
			tw: '標點擠壓<sup>D</sup> <small>縮窄行首、行尾及連續全寬標點的寬度（需要瀏覽器及字型支援）</small>',
			hk: '標點擠壓<sup>D</sup> <small>縮窄行首、行尾及連續全寬標點的寬度（需要瀏覽器及字體支持）</small>',
		},
	},
	withResourceLoader: false,
	defaultEnabled: true,
	type: 'styles',
} satisfies GadgetMeta

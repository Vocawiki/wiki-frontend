import { defineGadget } from '@/tools/gadget'

export default defineGadget({
	description: { zh: { cn: '全站支持库', tw: '全站支援庫', hk: '全站支持庫' } },
	withResourceLoader: true,
	defaultEnabled: false,
	hidden: true,
	type: 'general',
})

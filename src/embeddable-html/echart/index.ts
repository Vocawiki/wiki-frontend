import type { ResourceLoaderQueue } from '~/@types/rlq'

;(window.RLQ ??= [] as unknown as ResourceLoaderQueue).push([
	[],
	async () => {
		const app = $('.echart-app')
		if (app.length === 0) return

		const { init: initEcharts } = await import('echarts')

		app.each((_, ele) => {
			const self = $(ele)
			try {
				// 配置结构由页面内的 JSON 决定，这里只声明用到的字段
				const data = JSON.parse(self.find('.echart-data').text()) as {
					tooltip?: Record<string, unknown>
				}
				if ($.isPlainObject(data.tooltip)) {
					data.tooltip!.renderMode = 'richText'
				}
				const chartNode = self.find('.echart-main')
				let width = Number.parseInt(ele.dataset.width!, 10)
				let height = Number.parseInt(ele.dataset.height!, 10)
				if (width <= 160) {
					width = 1200
				}
				if (height <= 90) {
					height = 675
				}
				chartNode.width(width).height(height)
				initEcharts(chartNode[0]).setOption(data)
			} catch (error) {
				self.text(`${String(error)}\n${(error as Error).stack?.split('\n').slice(1).join('\n')}`)
			}
		})
	},
])

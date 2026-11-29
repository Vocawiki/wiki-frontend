/**
 * 进入代码仓库前的贡献者见 https://voca.wiki/MediaWiki:Gadget-Purge.js?action=history
 */

/**
 * 刷新缓存按钮
 * 修改自 https://zh.wikipedia.org/w/index.php?title=User:%E6%A1%90%E7%94%9F%E3%81%93%E3%81%93/js/Gadget-purge.js&oldid=69943550
 * 作者：桐生ここ https://zh.wikipedia.org/wiki/User:%E6%A1%90%E7%94%9F%E3%81%93%E3%81%93
 */

declare global {
	interface Window {
		gadgetPurging?: boolean
	}
}

const purge = async (): Promise<void> => {
	if (window.gadgetPurging) return
	window.gadgetPurging = true
	try {
		mw.notify(wgULS('刷新中', '清除中'))
		const result = (await new mw.Api().post({
			format: 'json',
			action: 'purge',
			titles: mw.config.get('wgPageName'),
			formatversion: 2,
		})) as { purge: { purged?: boolean }[] }
		if (result.purge[0]?.purged) {
			mw.notify(wgULS('刷新成功', '清除成功'))
			location.reload()
		} else {
			mw.notify(wgULS('刷新失败', '清除失敗'), { type: 'error' })
			console.error('刷新失败')
			window.gadgetPurging = false
		}
	} catch (error) {
		mw.notify(wgULS('网络连接出错', '網路連接出錯', undefined, undefined, '網絡連接出錯'), {
			type: 'error',
		})
		console.error('网络/API错误:', error)
		window.gadgetPurging = false
	}
}

if (mw.config.get('wgIsArticle')) {
	const portletLink = mw.util.addPortletLink(
		'p-cactions',
		// oxlint-disable-next-line eslint/no-script-url -- portlet 链接需以伪协议占位，否则点击会跳转
		'javascript:void(0)',
		wgULS('刷新缓存', '清除快取'),
		'ca-purge',
	)
	if (portletLink) {
		$(portletLink).on('click', () => {
			void purge()
		})
	}
}

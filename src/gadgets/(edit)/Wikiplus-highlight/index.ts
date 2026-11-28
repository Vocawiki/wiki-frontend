const { wgIsArticle, wgAction } = mw.config.get(['wgIsArticle', 'wgAction'])
if (wgIsArticle && wgAction === 'view') {
	// @ts-expect-error: mw.libs is used for assigning third-party libraries
	mw.libs.wphl = { cmVersion: 6 }
	// @ts-expect-error: 作者未导出类型
	void import('wikiplus-highlight')
}

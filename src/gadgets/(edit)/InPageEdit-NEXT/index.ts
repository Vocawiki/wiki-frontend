// @ts-expect-error 无需类型声明
void import('https://cdn.jsdelivr.net/npm/@inpageedit/core/dist/index.js')
// 必须得用这个黑盒dist，IPE只设计了这种使用方式，不能`import('@inpageedit/core')`自己打包。
// 具体而言，我操这他妈用的不是CSS模块，而是放了一个dist/style.css在dist/index.js旁边，然后通过`./style.css`去请求，这你受得了吗？
// https://github.com/inpageedit/inpageedit-next/blob/db0d3b512001414789706adc6bb7209ca3193162/packages/core/src/InPageEdit.ts#L161
// 令人汗颜。不过说到底还是因为`import('@inpageedit/core')`本身就是一种undocumented behavior，也怪不得人家。

# HTTP API 使用文档

面向调用方（MediaWiki 的 `RawHtmlComponent` 扩展，以及调试用的人）。
协议的权威说明见 [`specification.md`](specification.md)；本文只说**这个服务**提供什么、
怎么调用、出错时看到什么。

服务默认监听 `:3000`，对外有三个端点。

| 方法 | 路径                 | 鉴权 | 用途                   |
| ---- | -------------------- | ---- | ---------------------- |
| POST | `/api/v0/render`     | 无   | 渲染一页上的所有组件   |
| GET  | `/api/v0/components` | 无   | 组件清单（名字与说明） |
| GET  | `/healthz`           | 无   | 存活探针               |

> 失效是反方向的：服务调用 **MediaWiki** 的失效端点，不是本服务的接口，见文末。

## POST /api/v0/render

### 请求头

| 头                             | 必填 | 说明                                                |
| ------------------------------ | ---- | --------------------------------------------------- |
| `Content-Type`                 | 是   | `application/json`                                  |
| `X-Component-Protocol-Version` | 是   | 主版本必须为 `1`，小版本随意（`1.0`、`1.7` 都可以） |

### 请求体

```json
{
	"contentLanguage": "zh-hans",
	"components": [
		{ "id": "c1", "use": "ExampleCard", "props": { "title": "你好", "count": 3 } },
		{ "id": "c2", "use": "ExampleCard", "props": {} }
	]
}
```

| 字段                 | 说明                                    |
| -------------------- | --------------------------------------- |
| `contentLanguage`    | 页面内容语言，整批共用，会传给组件      |
| `components[].id`    | 本次请求内唯一，仅用于把结果对回去      |
| `components[].use`   | 组件名，即标签的 `use` 参数             |
| `components[].props` | 标签内容（JSON 对象）；缺省按 `{}` 处理 |

上限：一次最多 500 个组件，`props` 里的内容不做大小限制（扩展侧本身限制 64 KiB/组件）。

### 响应

状态码 **200**，`Content-Type: application/json`，并带 `X-Component-Protocol-Version: 1.0`。
体是数组，每个元素对应一个请求里的 `id`（顺序无关）：

```json
[
	{
		"id": "c1",
		"etag": "ExampleCard:sha256:Xy2gp46pCL2CRkGE7c8R4kxg_tWZTBpp7xWxVNNHumE",
		"success": true,
		"content": {
			"inPlace": "<article class=\"example-card\">…</article>",
			"head": "<style>…</style>"
		},
		"metrics": { "timeCostMs": 4 }
	},
	{
		"id": "c2",
		"etag": "ExampleCard:sha256:…",
		"success": false,
		"content": { "inPlace": "<strong class=\"error\">组件“…”暂时不可用</strong>" },
		"warning": "props不合法：title: 必填",
		"metrics": { "timeCostMs": 1 }
	}
]
```

| 字段           | 说明                                                        |
| -------------- | ----------------------------------------------------------- |
| `id`           | 原样回传                                                    |
| `etag`         | `{组件名}:sha256:{Base64URL}`，内容变了就变，见下           |
| `success`      | 布尔。`false` 时 `content` 仍然照常插入，页面上看到一句错误 |
| `content`      | `inPlace`（正文）/ `head` / `body`，缺省表示该位置不插入    |
| `warning`      | 只在编辑预览显示给编辑者的纯文本                            |
| `associations` | 可选，声明页面"链入"的页面/外链/分类/文件                   |
| `metrics`      | `timeCostMs`，组件真实耗时，会进 NewPP 报告                 |

**组件失败不会让整批失败**：未知组件、props 不合规、渲染抛错、超时，都变成一个
`success: false` 的元素。只有请求本身不合法（协议版本、JSON、结构）才返回非 200。

### 三段里到底是什么

`content` 的三段是 RSC 岛的输出，调用方只管按位置插入，不需要理解内容：

| 位置      | 内容                                                                                             |
| --------- | ------------------------------------------------------------------------------------------------ |
| `head`    | `<style>`（容器 `display:contents` 重置）+ `modulepreload` + 客户端入口 `<script type="module">` |
| `inPlace` | `<div data-rsc-id="i-…">` 包着的**完整 SSR HTML**，注水前就能看能搜                              |
| `body`    | 一段内联 `<script>`，把 Flight payload 推给 `globalThis.__RSC_ISLANDS__`                         |

- 同一页多个组件会各带一份 `head`：脚本按 URL 去重、样式按 href 去重，重复插入是安全的；
- `head` 里的脚本/样式地址可能是**绝对地址**（本服务配了 `ASSETS_ORIGIN` 时），
  它们指向本服务上的 `dist/client`，带 `access-control-allow-origin: *`；
- `body` 里的脚本必须在客户端入口执行**之前**出现（它就是普通的同步脚本，插在 `</body>` 前正好）；
- 注水成功后容器会多出 `data-rsc-hydrated` 属性，可以用 CSS 做"可交互后才能点"这类处理。

### 非 200 的情况

| 状态码 | 场景                                                 | 响应体                           |
| ------ | ---------------------------------------------------- | -------------------------------- |
| `400`  | 协议版本缺失/主版本不符；请求体不合规；JSON 解析失败 | `{ "error": …, "details": […] }` |
| `404`  | 路径写错                                             | `{ "error": "not found" }`       |
| `500`  | 服务自身异常（极少见，组件错误不会走到这里）         | `{ "error": "internal error" }`  |

扩展对非 200 的响应**不读响应体**，整批按失败处理并在页面显示通用错误。
所以这里的响应体只是给人排查用的。

### 示例

```sh
# 一个组件
curl -s http://127.0.0.1:3000/api/v0/render \
  -H 'Content-Type: application/json' \
  -H 'X-Component-Protocol-Version: 1.0' \
  -d '{"contentLanguage":"zh-hans","components":[
        {"id":"c1","use":"ExampleCard","props":{"title":"你好","count":3}}]}'

# 一页多个组件
curl -s http://127.0.0.1:3000/api/v0/render \
  -H 'Content-Type: application/json' \
  -H 'X-Component-Protocol-Version: 1.0' \
  -d '{"contentLanguage":"zh-hant","components":[
        {"id":"c1","use":"ExampleCard","props":{}},
        {"id":"c2","use":"Missing","props":{}}]}'

# 看响应头
curl -i -X POST http://127.0.0.1:3000/api/v0/render \
  -H 'Content-Type: application/json' \
  -H 'X-Component-Protocol-Version: 1.0' \
  -d '{"contentLanguage":"zh-hans","components":[{"id":"c1","use":"ExampleCard","props":{}}]}'
```

### GET /api/v0/components

```json
{ "components": [{ "name": "ExampleCard", "description": "示例卡片" }] }
```

排错用：确认组件名有没有写错、服务里到底装了哪些组件。

`/healthz`：

```sh
curl -s http://127.0.0.1:3000/healthz
# {"status":"ok"}
```

只表示进程能响应，不检查 Redis 与上游数据源。

## ETag

```
etag = {组件名}:sha256:{渲染结果字符串的SHA-256，Base64URL}
```

- 只由渲染结果决定：同样的 `(use, props, contentLanguage)` 得到同样的 ETag；
- 内容变了 ETag 就变，扩展据此判断页面缓存是否还能用；
- 长度不超过 255 字节（组件名限制在 200 字节以内）。

服务同时把它写进 Redis（`{前缀}:etag:{组件名}:{props哈希}`），用于之后精确失效。

## 失效（服务 → MediaWiki）

服务调用 wiki 的失效端点，让用到旧 ETag 的页面重渲染：

```http
POST {wiki}/rest.php/rawhtml-component/v0/invalidate
Authorization: Bearer <WIKI_INVALIDATE_SECRET>
Content-Type: application/json
```

| 场景                   | 请求体                                     |
| ---------------------- | ------------------------------------------ |
| 服务版本变化（启动时） | `{"all":true,"mode":"stale"}`              |
| 一组组件作废           | `{"prefix":"ExampleCard:","mode":"stale"}` |
| 精确若干个 ETag        | `{"etags":[…],"mode":"refresh"}`           |

`stale` 只标记页面过期，等读者访问才重渲染；`refresh` 立刻重渲染。失败会记 `error` 日志，
但不会让渲染请求失败——渲染和失效是两条独立的链路。

更多细节（`prefix`/`all` 的语义、两种模式的代价、注意事项）见规范 §5。

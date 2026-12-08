# @vocawiki/render-service

Vocawiki 的**组件渲染服务**：MediaWiki 解析页面时，把一页上所有 `<component use="…">` 一次 POST 过来，
服务返回每个组件的 HTML、ETag 与关联信息，扩展把结果插进页面并随解析器缓存一起保存。

```text
编辑者写 <component use="ArticleCard">{ "id": 3 }</component>
        │
        ▼
MediaWiki 解析页面 ──POST /api/v0/render（一页一次）──▶ 本服务
        │                                              │
        │ ◀──────────── JSON 结果 ────────────────────┘
        ▼
结果进入该页的解析器缓存，页面照常输出
```

协议的权威说明见 [`docs/specification.md`](docs/specification.md)（由 MediaWiki 扩展提供）。
本包如何实现、怎样加组件、怎样部署，见下面的文档。

## 快速开始

```sh
pnpm i
pnpm --filter @vocawiki/render-service dev      # tsx watch，默认监听 3000
pnpm --filter @vocawiki/render-service test     # Vitest
pnpm --filter @vocawiki/render-service build    # Rolldown → dist/
```

服务不依赖 Redis 也能启动：连不上时降级为"不记录 ETag"，渲染照常。

```sh
curl -s http://127.0.0.1:3000/api/v0/render \
  -H 'Content-Type: application/json' \
  -H 'X-Component-Protocol-Version: 1.0' \
  -d '{"contentLanguage":"zh-hans","components":[
        {"id":"c1","use":"ExampleCard","props":{"title":"你好","count":3}}]}'
```

## 写一个组件

组件就是"一个 zod props schema + 一个渲染函数"，放在 `src/components/<组件名>/index.ts`，
再加进 `src/components/index.ts` 的数组：

```ts
import * as z from 'zod'

import { defineComponent } from '~/component/define'
import { escapeHtml } from '~/component/html'
import type { TrustedHtmlString } from '~/types'

export const exampleCard = defineComponent({
	name: 'ExampleCard',
	description: '示例卡片',
	props: z.object({
		title: z.string().min(1).describe('标题'),
		count: z.number().int().default(0).describe('计数'),
	}),
	render({ props }) {
		return {
			inPlace: `<article>
				<h2>${escapeHtml(props.title)}</h2>
				${escapeHtml(props.count)}
			</article>` as TrustedHtmlString,
		}
	},
})
```

`props` 已经过 schema 校验；`TrustedHtmlString` 表示可信 HTML，需自己处理转义。
开发预览（`dev-preview`）会按 schema 自动生成表单，所以建议给字段写 `.describe()`。

## 目录

| 路径              | 内容                                                |
| ----------------- | --------------------------------------------------- |
| `src/app.ts`      | Elysia 应用：`POST /api/v0/render`、`GET /healthz`  |
| `src/component/`  | `defineComponent`、组件注册表、HTML 转义            |
| `src/render/`     | 单组件渲染、整批渲染、ETag 计算与 Redis key         |
| `src/store/`      | Redis 客户端与 ETag 存储（含降级实现）              |
| `src/wiki/`       | 调用 MediaWiki 失效端点                             |
| `src/lifecycle/`  | 启动时的版本比对                                    |
| `src/components/` | 具体组件（目前只有示例组件）                        |
| `test/`           | Vitest 测试                                         |
| `docs/`           | 开发、部署、API 文档；`specification.md` 是协议原文 |
| `Dockerfile`      | 构建上下文是**仓库根目录**，见 `docs/deployment.md` |

## 文档

- [`docs/specification.md`](docs/specification.md)：协议规范（扩展侧写的，服务必须遵守）
- [`docs/development.md`](docs/development.md)：代码结构、请求生命周期、ETag 与失效设计
- [`docs/api.md`](docs/api.md)：HTTP 接口使用说明（含 curl 示例）
- [`docs/deployment.md`](docs/deployment.md)：环境变量、Docker、GitHub Actions 发布
- [`docs/webhook-api.md`](docs/webhook-api.md)：部署服务器上的 webhook 接口

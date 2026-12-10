# @vocawiki/render-service

Vocawiki 的**组件渲染服务**：MediaWiki 解析页面时，把一页上所有 `<component use="…">` 一次 POST 过来，
服务用 React Server Components 把每个组件渲染成一段「岛」，返回三段 HTML、ETag 与关联信息；
扩展把三段插进页面（head / 原位 / body 末尾），浏览器加载一次脚本后按需注水。

```text
编辑者写 <component use="ArticleCard">{ "id": 3 }</component>
        │
        ▼
MediaWiki 解析页面 ──POST /api/v0/render（一页一次）──▶ 本服务（Vite + RSC）
        │                                              │  每个组件：RSC → HTML + Flight payload
        │ ◀──── head / inPlace / body ────────────────┘
        ▼
结果进入该页的解析器缓存；浏览器注水后组件可交互
```

协议的权威说明见 [`docs/specification.md`](docs/specification.md)（由 MediaWiki 扩展提供）。

## 快速开始

```sh
pnpm i
pnpm --filter @vocawiki/render-service dev      # Vite dev server，默认 :3000
pnpm --filter @vocawiki/render-service test     # Vitest
pnpm --filter @vocawiki/render-service build    # Vite build（rsc / ssr / client 三个环境）→ dist/
pnpm --filter @vocawiki/render-service start    # node dist/rsc/index.js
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

一个组件是一个目录，两个文件：`props.ts`（schema）与 `index.tsx`（React 组件）。

```ts
// src/islands/components/ArticleCard/props.ts
import * as z from 'zod'

import { defineIslandProps } from '../../define'

export default defineIslandProps({
	description: '文章卡片',
	props: z.object({
		id: z.number().int().describe('文章id'),
	}),
})
```

```tsx
// src/islands/components/ArticleCard/index.tsx
import type { InferIslandProps } from '../../define'
import type { IslandProps } from '../../types'
import propsDefinition from './props'

type Props = InferIslandProps<typeof propsDefinition> & IslandProps

export default function ArticleCard({ id, island }: Props) {
	return <article lang={island.language}>…</article>
}
```

- 目录名就是组件名（标签的 `use` 参数），必须是 XML Name、≤200 字节；
- 默认是**服务端组件**；要交互就把 `'use client'` 子组件放进同一目录并在这里使用；
- `props` 已过 schema 校验（不可信输入），React 会自动转义文本；
- `island` 提供 `language`、`warn()`、`associate()`，见 [`docs/development.md`](docs/development.md)。

开发预览（`dev-preview` 的 `/Component:<组件名>`）会用 `props.ts` 自动生成表单，建议给字段写 `.describe()`。

## 目录

| 路径             | 内容                                                     |
| ---------------- | -------------------------------------------------------- |
| `src/server.ts`  | 进程入口：配置、Redis、版本守卫、Elysia 监听、静态资源   |
| `src/app.ts`     | Elysia 路由：`POST /api/v0/render`、清单、`GET /healthz` |
| `src/framework/` | RSC / SSR / 浏览器三个环境的入口                         |
| `src/islands/`   | 组件、注册表、清单、单岛渲染                             |
| `src/render/`    | 单组件流程、整批渲染、ETag 与岛 id                       |
| `src/store/`     | Redis 客户端与 ETag 存储（含降级实现）                   |
| `src/wiki/`      | 调用 MediaWiki 失效端点                                  |
| `src/lifecycle/` | 启动时的版本比对                                         |
| `test/`          | Vitest 测试                                              |
| `docs/`          | 开发、部署、API 文档；`specification.md` 是协议原文      |
| `Dockerfile`     | 构建上下文是**仓库根目录**，见 `docs/deployment.md`      |

## 文档

- [`docs/specification.md`](docs/specification.md)：协议规范（扩展侧写的，服务必须遵守）
- [`docs/development.md`](docs/development.md)：RSC 岛的原理、代码结构、组件契约、ETag 与失效
- [`docs/api.md`](docs/api.md)：HTTP 接口使用说明（含 curl 示例）
- [`docs/deployment.md`](docs/deployment.md)：环境变量、Docker、资源跨源、GitHub Actions 发布
- [`docs/webhook-api.md`](docs/webhook-api.md)：部署服务器上的 webhook 接口

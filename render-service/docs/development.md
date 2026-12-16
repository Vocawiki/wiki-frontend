# 开发文档

本文说明这个包内部怎么组织、一次请求经过哪些步骤、以及为什么这样设计。
协议本身（MediaWiki 会发什么、必须回什么）见 [`specification.md`](specification.md)，这里不重复。

## 为什么是 RSC 岛

MediaWiki 的页面不是 React 写的：扩展只要求「组件名 + props → 三段 HTML」，插进它自己生成的页面。
这正好是 RSC 的**岛（island）模式**：服务端把组件渲染成 HTML，浏览器只给那一块注水接管，
页面其余部分完全不需要 React。

```
<component use="ArticleCard">{ "id": 3 }</component>
        │
        ▼
MediaWiki 解析页面 ──POST /api/v0/render──▶ 渲染服务
        │                                     │  renderToReadableStream（只渲染这个岛）
        │ ◀── head / inPlace / body ──────────┘   ├─ ssr环境：Flight → HTML
        ▼                                        └─ 内联 Flight payload 留给浏览器
页面里插入三段HTML；浏览器加载一次客户端入口，按 data-rsc-id 注水
```

好处：

- 组件是普通的 React 组件，可以嵌套 `"use client"` 客户端组件（按钮、折叠、轮播……）；
- 注水前就是完整 HTML：首屏、SEO、禁用 JS 都正常；
- 一页多个组件各自独立注水，互不影响；扩展只保证同一 `(use, props)` 只请求一次。

代价与限制见本文末尾。

## 代码结构

```
src/
├── server.ts                 进程入口：读配置、连Redis、版本比对、Elysia监听
├── app.ts                    Elysia路由（也导出 Eden 用的应用类型）
├── client.ts                 Eden Treaty 客户端工厂（给 dev-preview 用）
├── public.ts                 包的对外入口（只含客户端-safe的东西）
├── config.ts                 环境变量的 zod schema 与跨字段校验
├── logging.ts                consola：info→stdout，warn/error→stderr
├── version.ts                服务版本（环境变量优先，退回 package.json）
├── env.d.ts                  `virtual:vite-rsc/assets-manifest` 的类型
├── framework/
│   ├── entry.ssr.tsx         Flight → HTML 字符串（renderIslandHtml）
│   └── entry.browser.tsx     浏览器入口：按 __RSC_ISLANDS__ 逐个注水
├── islands/
│   ├── components/<组件名>/
│   │   ├── index.tsx         岛本体（服务端组件，可含 "use client" 子组件）
│   │   └── props.ts          props schema + 说明（纯zod，可进浏览器）
│   ├── registry.tsx          glob 组件，组件名 = 目录名
│   ├── manifest.ts           glob props.ts，生成组件清单（不含React）
│   ├── catalog.ts            清单 → 按名字查找
│   ├── render.tsx            单岛渲染：Flight → 三段HTML
│   ├── assets.ts             片段里资源地址的origin（ASSETS_ORIGIN）
│   ├── validate.ts           组件名与 props.ts/index.tsx 的一致性检查
│   ├── types.ts              岛相关的类型
│   └── define.ts             defineIslandProps
├── protocol/                 协议常量、请求/响应 schema 与类型
├── render/
│   ├── etag.ts               ETag、岛id、props哈希、Redis key
│   ├── render-component.ts   单个组件：校验 → 渲染 → ETag → 存储
│   └── render-batch.ts       整批并行、共享截止信号、汇总日志
├── store/                    Redis 客户端、ETag 存储（含降级实现）
├── wiki/                     失效端点客户端
└── lifecycle/                启动时版本比对
```

依赖方向：`server → app → render → islands`，`store`/`wiki` 不反向依赖 HTTP 层，
所以测试里可以直接换掉 Redis、失效端点与**岛渲染器**。

## 一次请求的生命周期

1. **协议版本**：读 `X-Component-Protocol-Version`，主版本不是 `1` 直接返回 400。
   扩展对非 200 的响应不读响应体，所以状态码本身要正确，细节只写日志。
2. **请求体验证**：zod 校验 `contentLanguage`、`components[]`（最多 500 个）。
3. **共享截止时间**：`AbortSignal.timeout(RENDER_BUDGET_MS)`。
   MediaWiki 对**整批**请求只有 1 秒，因此所有组件共享一个预算（默认 800ms）。
4. **组件并行渲染**：`Promise.all`，每个组件独立失败：
   - 未知组件 → `success: false` + 提示；
   - props 过不了 schema → `success: false`，提示里带字段路径；
   - 渲染抛错 / 超时 → `success: false`，页面上是一句"暂时不可用"。
5. **片段映射**：岛的 `head` → `content.head`，`html` → `content.inPlace`，`bodyEnd` → `content.body`。
6. **ETag 与 Redis**：`{组件名}:sha256:{三段拼接的哈希}` 写入 Redis（写失败只记日志）。
7. **响应**：数组 + `X-Component-Protocol-Version` 响应头，`metrics.timeCostMs` 是真实耗时。

## 组件契约

一个组件是一个目录，两个文件：

```ts
// src/islands/components/ArticleCard/props.ts
import * as z from 'zod'

import { defineIslandProps } from '../../define'

export default defineIslandProps({
	description: '文章卡片', // 可选，开发预览与清单里会显示
	props: z.object({
		// 必须是 zod 对象：不可信输入先过它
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

- 组件名 = 目录名，必须是 XML Name（字母、数字、`_`、`-`、`.`、`:`，非 ASCII 也可），≤200 字节。
- `props.ts` 与 `index.tsx` 必须成对出现，启动时会检查。
- `props.ts` 只有 zod，所以开发预览能**不引入React**就拿到schema生成表单。
- 组件默认是**服务端组件**：只在服务端渲染成 HTML，不向浏览器发送代码。
- 需要交互时，把客户端组件放进目录（如 `like-button.tsx`，首行 `'use client'`）并在组件里使用。

### 服务提供的 `island` prop

服务会给每个组件额外传一个 `island`：

| 字段        | 说明                                            |
| ----------- | ----------------------------------------------- |
| `language`  | 页面内容语言（`contentLanguage`）               |
| `warn`      | `warn('…')`：给正在预览的编辑者的一句纯文本提示 |
| `associate` | 声明本页"看起来"链入的页面/外链/分类/文件       |

```tsx
export default function DraftNotice({ island }: IslandProps) {
	island.warn('草稿状态下缺少数据')
	island.associate({ categories: ['News'], linkedPages: ['Main Page'] })

	return <p>…</p>
}
```

**为什么不用 React context**：`react-server` 条件下 `react` 不导出 `createContext`（服务端组件不支持
context），所以只能作为 prop 传进去。需要它的组件把 `IslandProps` 并进自己的 props 类型即可。

注意 `island` 的名字是保留的：props schema 里不要再声明同名字段；它也不会被序列化进浏览器，
因为组件是服务端组件，props 只在服务端用。

### 样式

在服务端组件里直接写 `<style>`（不要用 `precedence`，那会被 React 提升到片段最前面，
注水时服务端树比客户端树多出节点）。样式会跟着岛一起插进页面。

## 岛 id

```
id = `i-${hash({ 组件名, contentLanguage, props })}`
```

- 稳定：同一份输入永远同一个 id。页面（及其解析器缓存）里存着 `data-rsc-id` 与内联 payload，
  两者靠 id 对上，所以**不能**用随机 id；
- 唯一：不同组件/语言/props 不会撞；
- 长度 45，满足 `[a-zA-Z0-9_-]{1,64}`。

## ETag

```
etag = `${组件名}:sha256:${SHA-256(inPlace\0head\0body) → Base64URL}`
```

任一片段变化都会产生新 ETag。ETag ≤ 200 + 8 + 43 = 251 字节，在 MediaWiki 的 255 字节限制内
（这也是组件名限制 200 字节的原因）。

Redis 里存"当前这份结果叫什么"，key 为 `{前缀}:etag:{组件名}:{props的object hash}`。
props 的哈希用 `ohash` 的 `hash()`，对 key 顺序不敏感；**哈希里额外带上了 `contentLanguage`**，
否则同 props 的不同语言会互相覆盖 ETag。key 带 TTL（默认 30 天），每次渲染刷新。

它不缓存渲染结果本身——渲染是纯函数，重渲染比缓存整份 HTML 更简单。

## 资源地址与 CORS

片段里的脚本、样式都是**站点根相对**的（`/assets/index-xxx.js`），因为构建产物就放在 `dist/client`，
由本服务的静态路由按原路径提供。

但片段会被插到**别的源**的页面上（Vocawiki、开发预览），根相对路径会指到那个页面自己的站点，所以要配
`ASSETS_ORIGIN`：

| 场景             | 配置                                    |
| ---------------- | --------------------------------------- |
| 同源反代到本服务 | 留空                                    |
| 跨源直连         | `ASSETS_ORIGIN=https://rsc.example.com` |
| 本地开发         | 默认 `http://localhost:<PORT>`          |

静态资源响应带 `access-control-allow-origin: *`——`<script type="module">` 与 `modulepreload`
跨源加载都需要 CORS。

## 缓存失效与版本守卫

失效方向与服务请求相反：**服务调用 MediaWiki** 的
`POST {wiki}/rest.php/rawhtml-component/v0/invalidate`，用 `WIKI_INVALIDATE_SECRET` 认证。
两种模式（见规范 §5）：`refresh` 立刻重渲染，`stale` 只标记、等读者访问。本服务在 `all` 场景用 `stale`。

Redis 里还存着上次运行的服务版本（`{前缀}:version`，值来自镜像 tag）。启动时比对：

| 情况               | 行为                                                          |
| ------------------ | ------------------------------------------------------------- |
| 首次（Redis 为空） | 只写入版本，不通知失效                                        |
| 相同               | 什么也不做                                                    |
| 不同               | `{"all": true, "mode": "stale"}` → 清空所有 ETag → 写入新版本 |

通知失败时**不**清空 ETag、**不**更新版本，下次启动重试。版本守卫只在"本文件是进程入口"时执行，
`vite`/`vite preview` 下反复重启不会打扰 wiki。

## 开发与调试

```sh
pnpm --filter @vocawiki/render-service dev     # Vite dev server，默认 :3000
```

- 第一次请求会顺带编译模块，可能超过 800ms 的预算而报"渲染超时"；再请求一次就好。
- 改组件、改 `props.ts` 会即时热更新（客户端 chunk 走 HMR/整页刷新）。
- dev 下片段里的资源地址默认是 `http://localhost:3000`，开发预览（5173）与本地 wiki（18080）
  都能跨源取到；`server.cors` 已打开。

```sh
curl -s http://127.0.0.1:3000/api/v0/components     # 组件清单
curl -s -X POST http://127.0.0.1:3000/api/v0/render \
  -H 'Content-Type: application/json' -H 'X-Component-Protocol-Version: 1.0' \
  -d '{"contentLanguage":"zh-hans","components":[{"id":"c1","use":"ExampleCard","props":{"title":"hi"}}]}'
```

## 测试

```sh
pnpm --filter @vocawiki/render-service test
```

- `test/app.test.ts`：`app.fetch(new Request(...))` 直接打路由，覆盖协议头、CORS、清单、404；
- `test/render-component.test.ts`：片段映射、岛id、schema 失败、未知组件、抛错、超时、ETag；
- `test/etag*.test.ts`：ETag/岛id 的稳定性、key 格式、Redis 扫描与删除（假 Redis）；
- `test/invalidate.test.ts`：请求形状、分批、401、连不上；
- `test/version-guard.test.ts`：首次/相同/变化/通知失败；
- `test/validate.test.ts`：组件名与 props.ts/index.tsx 的配对检查；
- `test/helpers.ts`：内存版 ETagStore、假岛渲染器。

测试里不跑 React：`renderComponent` 收的是 `IslandRenderer` 函数，测试直接给假实现，
断言"收到什么 props、返回什么片段"，不需要 Vite 的 RSC 运行时。

## 构建

`vite build` 会按 `vite.config.ts` 里的三个环境依次构建：

| 环境     | 产物                | 职责                                                     |
| -------- | ------------------- | -------------------------------------------------------- |
| `client` | `dist/client/`      | 注水、客户端组件                                         |
| `ssr`    | `dist/ssr/index.js` | Flight → HTML 字符串                                     |
| `rsc`    | `dist/rsc/index.js` | **Elysia + RSC 序列化**（`node dist/rsc/index.js` 启动） |

第三方依赖保持外部依赖（只有 React 由插件内联）：ioredis 这类 CJS 库打包后容易坏，
运行时镜像因此带 `node_modules`（`pnpm install --prod`）。

## 加组件时的检查单

- [ ] 目录名是 XML Name，且不超过 200 字节
- [ ] `props.ts` 与 `index.tsx` 都在，schema 字段写了 `.describe()`（开发预览表单会用到）
- [ ] 需要语言/提示/关联时把 `IslandProps` 并进 props 类型
- [ ] 交互部分拆成 `'use client'` 子组件，别把整个岛标成客户端组件
- [ ] 组件是服务端组件：不要在渲染期回写全局状态，也不要依赖请求级上下文
- [ ] 样式用 `<style>` 写在组件里；不要用 `precedence`（会被提升出去）
- [ ] 可能慢的异步操作注意 1 秒的整批预算
- [ ] 在开发预览（`/Component:<组件名>`）里试过正常与异常输入

## 限制

- **不是流式**：岛要先渲染完才能返回三段完整 HTML。慢组件会拖住整个请求（有 800ms 预算兜底）。
- **岛内不能用 server action**：`"use server"` 的回调需要 POST 到本服务的 `_.rsc` 端点，
  而宿主页面不在那个路由下。要交互就写客户端组件 + 调你自己的 HTTP API。
- **多岛页面的 head 片段会重复**：ESM 脚本按 URL 去重、样式按 href 去重，重复插入是安全的。
- **服务端组件不能用 context**：需要共享数据就通过 `island` prop 传。

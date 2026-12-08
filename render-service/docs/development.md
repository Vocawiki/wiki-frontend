# 开发文档

本文说明这个包内部怎么组织、一次请求经过哪些步骤、以及为什么这样设计。
协议本身（MediaWiki 会发什么、必须回什么）见 [`specification.md`](specification.md)，这里不重复。

## 代码结构

```
src/
├── main.ts                  进程入口：读配置、连Redis、版本比对、监听
├── app.ts                   Elysia应用与路由（也导出 Eden 用的应用类型）
├── client.ts                Eden Treaty 客户端工厂（给 dev-preview 用）
├── config.ts                环境变量的 zod schema 与跨字段校验
├── logging.ts               consola：info→stdout，warn/error→stderr
├── version.ts               服务版本（环境变量优先，退回 package.json）
├── protocol/
│   ├── constants.ts         协议版本、路径、上限
│   ├── schemas.ts           请求体的 zod schema、失效响应 schema
│   └── types.ts             响应元素类型
├── component/
│   ├── define.ts            defineComponent 与组件契约类型
│   ├── registry.ts          组件注册表（启动即校验名字与重复）
│   └── html.ts              HTML 转义
├── render/
│   ├── etag.ts              ETag 计算、props哈希、Redis key 构造
│   ├── render-component.ts  单个组件的完整流程（校验→渲染→ETag→存储）
│   └── render-batch.ts      整批并行、共享截止信号、汇总日志
├── store/
│   ├── redis.ts             Redis 客户端与连接超时
│   └── etag-store.ts        ETag 存储接口、Redis 实现、降级实现
├── wiki/
│   └── invalidate.ts        失效端点客户端（带分批与错误类型）
├── lifecycle/
│   └── version-guard.ts     启动时版本比对 → 通知失效 → 清空ETag
└── components/
    ├── index.ts             组件清单
    └── example-card/        示例组件
```

依赖方向是单向的：`app → render → (component, store)`，`store`/`wiki` 不反向依赖 HTTP 层，
因此测试里可以直接构造假对象替换 Redis 与失效端点。

## 一次请求的生命周期

1. **协议版本**：读 `X-Component-Protocol-Version`，主版本不是 `1` 直接返回 400。
   扩展对非 200 的响应不读响应体，所以这个状态码本身要正确，细节只写日志。
2. **请求体验证**：zod 校验 `contentLanguage`、`components[]`（最多 500 个）。
   不合规时返回 400/422，整批失败——此时还没有产生任何组件结果。
3. **共享截止时间**：`AbortSignal.timeout(RENDER_BUDGET_MS)`。
   MediaWiki 对**整批**请求只有 1 秒，因此所有组件共享一个预算（默认 800ms），
   而不是每个组件各给 1 秒。这个信号会传进每个组件的 `RenderContext.signal`。
4. **组件并行渲染**：`Promise.all`，每个组件独立失败。
   - 未知组件 → `success: false` + 提示；
   - props 过不了 schema → `success: false`，提示里带字段路径；
   - 渲染抛错 → `success: false`，提示里带错误信息；
   - 超过截止时间 → `success: false`，提示"渲染超时"。
5. **ETag 与 Redis**：成功时计算 `{组件名}:sha256:{Base64URL}` 并写入 Redis（写失败只记日志）。
6. **响应**：数组 + `X-Component-Protocol-Version` 响应头，`metrics.timeCostMs` 是组件真实耗时。

渲染函数拿到的 `props` 是 schema 解析后的结果（默认值已填、未知字段已丢弃），
类型上也是精确的——这部分由 `defineComponent` 的泛型保证。

## 组件契约

```ts
defineComponent({
	name: 'ExampleCard',            // 标签的 use，必须是 XML Name，≤200 字节
	description: '示例卡片',         // 可选，只给开发预览看
	props: z.object({ … }),         // 必须是 zod 对象
	render(context) { … },          // 返回 RenderOutput 或 Promise
})
```

`RenderContext`：

| 字段              | 说明                                      |
| ----------------- | ----------------------------------------- |
| `props`           | 已校验的 props                            |
| `contentLanguage` | 页面内容语言，整批共用                    |
| `signal`          | 批次截止信号，组件内的 `fetch` 等应传下去 |
| `log`             | 带组件名 tag 的 consola 实例              |

`RenderOutput`：

| 字段           | 说明                                       |
| -------------- | ------------------------------------------ |
| `inPlace`      | 插入标签位置，唯一出现在正文里的部分       |
| `head`         | 插入 `</head>` 之前，放样式                |
| `body`         | 插入 `</body>` 之前，放脚本                |
| `warning`      | 只在编辑预览显示给编辑者的纯文本           |
| `associations` | 让页面"看起来"链入的页面、外链、分类、文件 |

注意：

- **输出会被原样插入页面**，扩展不做转义。自己转义。
- 不要拼接模板路径/文件路径到 props，props 是 wiki 编辑者写的。
- 不要在渲染过程中回调 wiki 的 `api.php`：解析正占着 PHP worker，互等会死锁。
  要数据就直连数据库/只读副本，或在服务侧缓存。
- 组件模块应保持"纯"：`dev-preview` 会把组件模块打进浏览器包，别在模块顶层 `import` Node 专属 API。

## ETag

```
etag = `${组件名}:sha256:${SHA-256(渲染结果字符串) → Base64URL}`
```

"渲染结果字符串"是 `inPlace`、`head`、`body` 按固定顺序拼接（用 `\0` 分隔），
所以任一处变化都会产生新 ETag；位置互换也不会撞在一起。ETag 长度 ≤ 200 + 8 + 43 = 251 字节，
在 MediaWiki 的 255 字节限制内（这也是组件名限制 200 字节的原因）。

Redis 里存的是"当前这份结果叫什么"，key 为：

```
{前缀}:etag:{组件名}:{props的object hash}
```

`props` 的哈希用 `ohash` 的 `hash()`，对 key 顺序不敏感。
**哈希里额外带上了 `contentLanguage`**：同一份 props 在不同语言下可能是不同 HTML，
只按 props 哈希会让两种语言互相覆盖对方的 ETag，失效时就找不到正确的那个。
key 带 TTL（默认 30 天），每次渲染刷新。

它的用途是"知道某个 `(组件, props, 语言)` 现在对应哪个 ETag"，从而能精确失效；
它不缓存渲染结果本身——渲染是纯函数，重渲染比缓存整份 HTML 更简单。

## 缓存失效

失效方向与服务请求相反：**服务调用 MediaWiki** 的
`POST {wiki}/rest.php/rawhtml-component/v0/invalidate`，用 `WIKI_INVALIDATE_SECRET` 认证。

两种模式（见规范 §5）：

- `refresh`：标记页面过期并立刻重渲染；
- `stale`：只标记，等下一位读者访问时再重渲染。

本服务在 `all` 场景用 `stale`（让冷门页面不白烧 CPU）。`etags` 超过 1000 个时自动分批。

### 启动时的版本守卫

Redis 里存着上次运行的服务版本（`{前缀}:version`，值来自镜像 tag）。启动时比对：

| 情况               | 行为                                                                   |
| ------------------ | ---------------------------------------------------------------------- |
| 首次（Redis 为空） | 只写入版本，不通知失效（否则每建一个新 Redis 就全站重渲染）            |
| 相同               | 什么也不做                                                             |
| 不同               | `{"all": true, "mode": "stale"}` 通知失效 → 清空所有 ETag → 写入新版本 |

通知失败时**不**清空 ETag、**不**更新版本，下次启动重试；期间 wiki 仍按旧 ETag 工作。
未配置失效端点时同样跳过（清空 ETag 却没法通知，只会让失效能力凭空消失）。

## 配置与日志

配置全部来自环境变量，见 [`deployment.md`](deployment.md) 的表格。
只给 `WIKI_INVALIDATE_URL` 不给密钥（或反过来）会直接启动失败——那多半是配置漏了。

日志用 consola：`info`/`debug` 走 **stdout**，`warn`/`error` 走 **stderr**。
默认 `LOG_LEVEL=info` 会打出：配置摘要（密钥只打长度）、组件清单、每批请求的组件数/失败数/耗时、
每个组件的 ETag 与耗时；`debug` 额外打出每个组件的渲染细节与失效请求体。

Redis 连不上时：记 `error`，停掉重连，改用降级 ETag 存储，服务照常提供渲染，
只是之后无法精确失效（`all` 失效仍然有效，因为它不依赖 Redis 里的记录）。

## 测试

```sh
pnpm --filter @vocawiki/render-service test
```

- `test/app.test.ts`：用 `app.fetch(new Request(...))` 直接打路由，覆盖协议头、CORS、健康检查；
- `test/render-component.test.ts`：成功、未知组件、schema 失败、抛错、超时、返回不合规；
- `test/etag*.test.ts`：ETag 稳定性、key 格式、Redis 扫描/删除逻辑（假 Redis）；
- `test/invalidate.test.ts`：请求形状、分批、401、连不上；
- `test/version-guard.test.ts`：首次/相同/变化/通知失败；
- `test/helpers.ts`：内存版 ETagStore、测试组件。

测试里所有外部依赖都是假对象，不需要真的 Redis 或 wiki。

## 构建

Rolldown 配置见 `rolldown.config.ts`：

- `preserveModules`：一个源文件一个输出文件，堆栈能直接对应源码；
- `minify.compress`：压缩但**不** mangle 标识符；
- `minifyInternalExports: false`：默认会压缩内部导出名，关掉；
- 第三方依赖保持外部依赖（列表取自 `package.json` 的 `dependencies`）：
  ioredis 这类 CJS 库拆成模块后循环 `require` 会坏，Elysia 还会在运行时生成代码。
  所以运行时镜像需要 `node_modules`（由 `pnpm install --prod` 生成，见 Dockerfile）。

## 加组件时的检查单

- [ ] 名字是 XML Name，且不超过 200 字节（要和 etag 的固定部分一起放进 255 字节）
- [ ] props schema 是 zod 对象，字段写了 `.describe()`（开发预览的表单会用到）
- [ ] 所有插入 HTML 的文本都经过 `html` 模板或 `escapeHtml`
- [ ] 可能慢的异步操作把 `signal` 传下去
- [ ] 在 `src/components/index.ts` 里注册
- [ ] 在开发预览（`/Component:<组件名>`）里试过正常与异常输入

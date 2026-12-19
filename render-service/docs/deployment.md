# 部署文档

## 组成

```
GitHub Actions（打 tag v2026.1213.1400）
        │  构建镜像、推送到 GHCR
        ▼
   ghcr.io/<owner>/render-service:2026.1213.1400
        │  调用部署服务器的 webhook
        ▼
  部署服务器（拉镜像、重建容器）──▶ 容器:3000 ──▶ Redis
                                              └──▶ MediaWiki 失效端点
```

## 环境变量

| 变量                         | 默认值                    | 说明                                                            |
| ---------------------------- | ------------------------- | --------------------------------------------------------------- |
| `PORT`                       | `3000`                    | 监听端口                                                        |
| `HOST`                       | `0.0.0.0`                 | 监听地址                                                        |
| `REDIS_URL`                  | `redis://127.0.0.1:6379`  | 支持 `rediss://`（TLS）与 `redis://user:pass@host:port/1`       |
| `REDIS_KEY_PREFIX`           | `vocawiki:render-service` | 所有 key 的前缀，同库多环境时务必区分                           |
| `REDIS_ETAG_TTL_SECONDS`     | `2592000`（30 天）        | ETag 记录的过期时间                                             |
| `WIKI_INVALIDATE_URL`        | 无                        | 如 `https://voca.wiki/rest.php/rawhtml-component/v0/invalidate` |
| `WIKI_INVALIDATE_SECRET`     | 无                        | 与 `$wgRawHtmlComponentInvalidateSecret` 一致                   |
| `WIKI_INVALIDATE_TIMEOUT_MS` | `5000`                    | 调用失效端点的超时                                              |
| `RENDER_BUDGET_MS`           | `800`                     | 整批渲染的时间预算（MediaWiki 侧总共只有 1 秒）                 |
| `ASSETS_ORIGIN`              | 空（同源）                | 岛片段里脚本/样式的origin；跨源直连时填本服务对外地址           |
| `LOG_LEVEL`                  | `info`                    | `silent`/`error`/`warn`/`info`/`debug`/`trace`                  |
| `RENDER_SERVICE_VERSION`     | 镜像构建时的 tag          | 版本守卫用；本地开发默认取 `package.json`                       |

`WIKI_INVALIDATE_URL` 与 `WIKI_INVALIDATE_SECRET` 必须**同时**给或同时留空：
只给一个会直接启动失败（`ConfigError`），并打印是哪一个漏了。
两个都不给时服务照常渲染，只是版本变化不会通知 wiki——生产环境必须配。

## Redis

- 只需要单实例；只用到 `GET`/`SET EX`/`DEL`/`SCAN`，不用集群特性。
- 数据量很小：每个"组件 × props × 语言"一条，30 天过期。
- 连不上不影响渲染：启动时记 `error`、切到降级模式（不记 ETag），服务继续提供服务。
  这种情况下的代价是"没法精确失效"，`all` 失效仍然有效。
- key 都在 `REDIS_KEY_PREFIX` 下：`…:version` 与 `…:etag:*`，`SCAN` 只扫这两类。

## 构建镜像

构建上下文是**仓库根目录**（需要 pnpm workspace 的清单），`.dockerignore` 已排除无关内容：

```sh
docker build -f render-service/Dockerfile \
  --build-arg VERSION=2026.1213.1400 \
  -t ghcr.io/vocawiki/render-service:2026.1213.1400 .
```

Dockerfile 分三段：官方 pnpm 基础镜像（用 `pnpm runtime set node 26 -g` 安装 Node 26）→ 构建 → 运行时镜像。
构建阶段安装依赖并 Vite 打包（rsc / ssr / client 三个环境），再用 `pnpm deploy --prod` 生成自包含的生产目录；依赖安装通过 BuildKit cache mount 复用 pnpm store（`/var/cache/pnpm`，避免遮住基础镜像里的 Node 运行时）。`.dockerignore` 只保留 `render-service`、它用到的 `packages/bundler-config` 与 workspace 清单，其余内容（包括 `.env`、`.git`）不进构建上下文。
发布脚本构建时关闭 BuildKit 默认的 provenance/SBOM attestation（`--provenance=false --sbom=false`），避免 Docker 29 生成的 OCI 索引在推送到 GHCR 时被拒。
运行时镜像只复制 deploy 产物，`CMD` 是 `node dist/rsc/index.js`（Node 由 pnpm 装在基础镜像里），并带 `HEALTHCHECK`（打 `/healthz`）。`dist/client` 里的静态资源由服务自己按 `/assets/*` 提供。

本地跑一遍（`ASSETS_ORIGIN` 要给浏览器能访问到的地址，否则岛里的 JS 加载不出来）：

```sh
docker run --rm -p 3000:3000 \
  -e REDIS_URL=redis://host.docker.internal:6379 \
  -e ASSETS_ORIGIN=http://127.0.0.1:3000 \
  -e WIKI_INVALIDATE_URL=http://host.docker.internal:8080/rest.php/rawhtml-component/v0/invalidate \
  -e WIKI_INVALIDATE_SECRET=s3cret \
  -e LOG_LEVEL=debug \
  ghcr.io/vocawiki/render-service:2026.1213.1400

curl -s http://127.0.0.1:3000/healthz   # {"status":"ok"}
docker logs -f <容器名>                  # info 在 stdout，错误在 stderr
```

## 发布流程

容器与站内内容、Worker静态资源听**同一个**发布标签。`.github/workflows/deploy.yaml`在推送
`v<年>.<月日>.<时分>`（如`v2026.1213.1400`）时触发，其中的`deploy-container` job依次做：

1. 构建镜像并推送 `ghcr.io/<owner>/render-service:2026.1213.1400`（标签去掉`v`）；
2. 调部署服务器的 `POST /hooks/deploy`（见 [`webhook-api.md`](webhook-api.md)），
   请求体 `{"tag":"2026.1213.1400"}`，Bearer 密钥来自仓库 secrets。

具体步骤写在 [`deploy/src/render-service.ts`](../../deploy/src/render-service.ts)（部署包里的TypeScript脚本），
不再是一串内联bash。

`deploy-container`依赖`build`与`deploy-wiki`两个job：格式、lint、测试都跑过，
且新的客户端chunk已经在Worker上，容器才会上线。

发布步骤：

```sh
git tag v2026.1213.1400
git push origin v2026.1213.1400
```

需要的仓库 secrets：

| Secret                         | 说明                                            |
| ------------------------------ | ----------------------------------------------- |
| `RENDER_SERVICE_DEPLOY_URL`    | 部署服务器地址，如 `https://deploy.example.com` |
| `RENDER_SERVICE_DEPLOY_SECRET` | webhook 的 Bearer 密钥                          |

镜像推送到 GHCR 用内置的 `GITHUB_TOKEN`（job 里已声明 `packages: write`），无需额外 secret。
服务器侧拉取私有镜像时需要 `read:packages` 的凭据。

**回滚**：重新调用一次 webhook，把 `tag` 换成上一个版本号即可（部署是幂等的，`changed: false` 表示没变）：

```sh
curl -fsS -X POST "$DEPLOY_URL/hooks/deploy" \
  -H "Authorization: Bearer $DEPLOY_SECRET" \
  -H 'Content-Type: application/json' \
  -d '{"tag":"2026.1213.1200"}'
```

回滚后容器版本与Redis里记录的不同，启动时版本守卫会通知wiki全量`stale`并清空ETag——
这是预期行为，页面会按需重新渲染。

## 静态资源与跨源

岛片段里的 `<script>`、`<link>` 指向 `/assets/…`（构建时是根相对地址）。

**生产环境**：这些文件随站内资源一起部署到 Cloudflare Worker（见
[部署文档](../../docs/部署.md)），由 `https://voca.wiki/assets/*` 提供，与页面同源，
`ASSETS_ORIGIN` 留空即可。本服务自己也仍按 `/assets/*` 提供 `dist/client`，但那只在
`ASSETS_ORIGIN` 指向本服务时才会被用到。

其它接法：

1. **同源反代**：让 wiki 侧把 `/assets/*` 反代到本服务，`ASSETS_ORIGIN` 留空，片段里是相对路径；
2. **跨源直连**：`ASSETS_ORIGIN=https://rsc.example.com`，片段里变成绝对地址。客户端 chunk 用
   ES module 加载，跨源必须能通过 CORS（本服务已带 `ACAO: *`）。

不要把 `ASSETS_ORIGIN` 配成只有容器内部能解析的地址（如 `http://render-service:3000`）：
片段由**读者的浏览器**加载。

## MediaWiki 侧配置

```php
$wgRawHtmlComponentServiceUrl = 'http://render-service:3000/api/v0/render';
$wgRawHtmlComponentInvalidateSecret = 's3cret';   // 与 WIKI_INVALIDATE_SECRET 一致
// 需要额外请求头（例如内网鉴权）时：
$wgRawHtmlComponentHeaders = [ 'Authorization' => 'Bearer …' ];
// 超时预算（秒），服务侧 RENDER_BUDGET_MS 要比它小一点
$wgRawHtmlComponentTimeout = 1;
```

要求：

- 服务与 wiki 要能**双向**连通：wiki → 服务的 `/api/v0/render`，服务 → wiki 的失效端点。
- 作业队列必须真的在跑（`$wgJobRunRate` 或 cron 的 `runJobs.php`），否则失效只是排队不生效。
- 首次部署后先手动验证一次渲染，再验证一次失效（见下）。

## 上线检查清单

- [ ] `REDIS_URL` 指向的实例可用，`REDIS_KEY_PREFIX` 与同库其他服务不冲突
- [ ] `WIKI_INVALIDATE_*` 已配置，且密钥与 wiki 一致
- [ ] `RENDER_BUDGET_MS` 小于 wiki 的 `$wgRawHtmlComponentTimeout`（换算成毫秒）
- [ ] `ASSETS_ORIGIN` 是**浏览器**能访问到的地址（跨源直连时），或已配好 `/assets/*` 反代
- [ ] `curl /healthz` 返回 `{"status":"ok"}`
- [ ] 手工渲染一次：`curl -X POST …/api/v0/render` 返回 200、数组、`X-Component-Protocol-Version: 1.0`
- [ ] 手工失效一次：用一个真实 ETag 调 wiki 的失效端点，返回 `queued > 0`
- [ ] 日志两条流都能看到：`docker logs` 有 info，错误出现在 stderr
- [ ] 镜像里有 `RENDER_SERVICE_VERSION`（`docker inspect` 或首行启动日志）
- [ ] 版本变化后确认 wiki 上页面确实重渲染了（抽查一页）

## 排障

| 现象                                | 先看什么                                                                   |
| ----------------------------------- | -------------------------------------------------------------------------- |
| 页面显示"组件服务不可用"            | 服务日志是否有请求；网络是否通；协议版本头是否被中间层剥掉                 |
| 页面上的组件一直不更新              | 失效是否成功（`WIKI_INVALIDATE_*`）；wiki 的作业队列有没有在跑             |
| 启动日志出现"Redis不可用"           | `REDIS_URL`、网络、密码；此时渲染正常，但无法精确失效                      |
| 启动日志出现"通知MediaWiki失效失败" | 服务 → wiki 的连通性、密钥、`$wgRawHtmlComponentInvalidateSecret` 是否配置 |
| 组件耗时接近 `RENDER_BUDGET_MS`     | 组件内部慢（看 `metrics.timeCostMs` 与 NewPP 报告的差值），而不是网络      |

# Webhook 接口

服务默认监听 `:8080`，对外只有两个端点：`POST /hooks/deploy`（部署）与 `GET /healthz`（存活探针）。

## 鉴权

所有 `/hooks/*` 请求都必须带 Bearer 密钥：

```
Authorization: Bearer <WEBHOOK_SECRETS 中的任意一个>
```

- 方案名大小写不敏感，`Bearer` 之后的空白会被忽略
- 服务端可配置多个密钥（逗号分隔），**任一匹配即通过**，因此可以先加新密钥、旧 CI 跑完后删掉旧密钥来完成轮换
- 比较使用 SHA-256 摘要的恒定时比较，不因密钥长度或前缀产生时序差异

鉴权失败返回 `401`，并带 `WWW-Authenticate: Bearer`。

## POST /hooks/deploy

请求体（`Content-Type: application/json`，不允许未知字段）：

```json
{ "tag": "2026.1213.1400" }
```

| 字段  | 类型   | 必填 | 说明                                                                                                          |
| ----- | ------ | ---- | ------------------------------------------------------------------------------------------------------------- |
| `tag` | string | 是   | 镜像标签。即使要部署最新版也必须显式写 `latest`；不允许 `/`、`@`、空格，最长 128 字符，不能以 `.` 或 `-` 开头 |

**镜像仓库不能由调用方指定**——仓库固定在服务端配置里，请求体出现 `image`、`repository` 之类的字段会被拒绝（400）。

### 成功响应 `200`

```json
{
	"tag": "2026.1213.1400",
	"image": "ghcr.io/Vocawiki/app:2026.1213.1400",
	"imageId": "sha256:9f2c…",
	"container": { "id": "3b1e…", "name": "app" },
	"changed": true
}
```

`changed: false` 表示拉下来的镜像与正在运行的容器一致，服务直接返回、没有重启容器。可以把它当作幂等部署使用。

部署是**同步**的：响应返回时容器已经重建并启动（或已经失败）。拉取大镜像可能耗时较久，请把调用方的超时设得宽松一些（例如 5 分钟）。

### 失败响应

| 状态码 | `error.code`      | 场景                                                         |
| ------ | ----------------- | ------------------------------------------------------------ |
| `400`  | `invalid_request` | 请求体不是合法 JSON、缺少/非法 `tag`、出现未知字段           |
| `401`  | `unauthorized`    | 缺少或错误的 Bearer 密钥                                     |
| `409`  | `conflict`        | 已有部署在进行中                                             |
| `502`  | `deploy_failed`   | 拉取、删除旧容器或启动新容器失败（`cause` 会写进服务端日志） |
| `500`  | `internal`        | 未预期的错误                                                 |

错误体结构：

```json
{
	"error": {
		"code": "invalid_request",
		"message": "请求体不合法",
		"details": [{ "path": "tag", "message": "必填：镜像标签" }]
	}
}
```

`details` 只在校验失败时出现。`502` 时线上容器保持不变（先拉取、后重建）。

## GET /healthz

不需要鉴权，固定返回：

```json
{ "status": "ok" }
```

只表示进程还能响应，不检查 Docker 是否可用。

## 调用示例

```bash
curl -fsS -X POST "https://deploy.example.com/hooks/deploy" \
  -H "Authorization: Bearer $DEPLOY_SECRET" \
  -H 'Content-Type: application/json' \
  -d '{"tag":"'"$VERSION"'"}'
```

`VERSION` 是镜像标签；本仓库的发布流程由
[`deploy/src/render-service.ts`](../../deploy/src/render-service.ts) 负责，用的是去掉 `v` 的发布标签
（`v2026.1213.1400` → `2026.1213.1400`）。

GitHub Actions：

```yaml
- name: Deploy
  run: |
    curl -fsS -X POST "${{ secrets.DEPLOY_URL }}/hooks/deploy" \
      -H "Authorization: Bearer ${{ secrets.DEPLOY_SECRET }}" \
      -H 'Content-Type: application/json' \
      -d "{\"tag\":\"$VERSION\"}"
```

GitLab CI：

```yaml
deploy:
  script:
    - curl -fsS -X POST "$DEPLOY_URL/hooks/deploy"
        -H "Authorization: Bearer $DEPLOY_SECRET"
        -H 'Content-Type: application/json'
        -d "{\"tag\":\"$VERSION\"}"
```

`-f` 让 `curl` 在 4xx/5xx 时以非零码退出，部署失败能直接让流水线失败。需要排查失败原因时看服务端日志：`docker logs <webhook 容器名>`。

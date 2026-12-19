# syntax=docker/dockerfile:1

# 构建上下文是仓库根目录：
#   docker build -f render-service/Dockerfile -t render-service:1.2.3 .

# 官方 pnpm 镜像不带 Node，由 pnpm 安装项目需要的 Node 26
FROM ghcr.io/pnpm/pnpm:12 AS base
RUN pnpm runtime set node 26 -g

# ---------------------------------------------------------------------------
# 构建：安装依赖 → Vite打包（rsc / ssr / client 三个环境）→ pnpm deploy 收集生产文件
# ---------------------------------------------------------------------------
FROM base AS build
WORKDIR /app
COPY . .
RUN --mount=type=cache,id=pnpm,target=/var/cache/pnpm \
	pnpm install --store-dir /var/cache/pnpm --frozen-lockfile --filter @vocawiki/render-service...
RUN NODE_ENV=production pnpm --filter @vocawiki/render-service build
# 根 package.json 的 "deploy" 脚本会遮蔽 pnpm 内置的 deploy 命令，构建阶段先移除
RUN pnpm pkg delete scripts.deploy
RUN --mount=type=cache,id=pnpm,target=/var/cache/pnpm \
	pnpm deploy --store-dir /var/cache/pnpm --frozen-lockfile --filter @vocawiki/render-service --prod /prod/render-service

# ---------------------------------------------------------------------------
# 运行时
# ---------------------------------------------------------------------------
FROM base AS runtime

ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0

COPY --from=build /prod/render-service /prod/render-service
WORKDIR /prod/render-service

# 服务版本进Redis，用于判断"换了版本→所有页面都要重渲染"。由CI用镜像tag注入。
ARG VERSION=0.0.0
ENV RENDER_SERVICE_VERSION=${VERSION}

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=15s --retries=3 \
	CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "dist/rsc/index.js"]

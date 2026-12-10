# syntax=docker/dockerfile:1

# 构建上下文是仓库根目录：
#   docker build -f render-service/Dockerfile -t vocawiki/render-service .

FROM node:26-alpine AS build-base
# Node 26不再自带corepack，需要单独安装；corepack会按 package.json 的 packageManager 准备pnpm
RUN npm install -g corepack@latest && corepack enable
WORKDIR /app

# ---------------------------------------------------------------------------
# 依赖安装：只复制清单文件，让这一层能被缓存
# ---------------------------------------------------------------------------
FROM build-base AS deps-build
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY render-service/package.json render-service/package.json
# 渲染服务用到 @vocawiki/utils（workspace依赖），安装时要能解析到
COPY packages/utils/package.json packages/utils/package.json
RUN pnpm install --frozen-lockfile --filter @vocawiki/render-service...

# ---------------------------------------------------------------------------
# 构建：Vite打包（rsc / ssr / client 三个环境），输出到 render-service/dist
# ---------------------------------------------------------------------------
FROM deps-build AS build
COPY render-service/tsconfig.json render-service/vite.config.ts render-service/
COPY render-service/src render-service/src
COPY packages/utils packages/utils

RUN pnpm --filter @vocawiki/render-service build

# ---------------------------------------------------------------------------
# 生产依赖：只要 dependencies，不含 vite/vitest 等
# ---------------------------------------------------------------------------
FROM build-base AS deps-production
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY render-service/package.json render-service/package.json
COPY packages/utils/package.json packages/utils/package.json
RUN pnpm install --frozen-lockfile --prod --filter @vocawiki/render-service...

# ---------------------------------------------------------------------------
# 运行时
# ---------------------------------------------------------------------------
FROM node:26-alpine AS runtime

ENV NODE_ENV=production
WORKDIR /app

COPY --from=deps-production /app/node_modules ./node_modules
COPY --from=deps-production /app/render-service/node_modules ./render-service/node_modules
COPY --from=build /app/render-service/dist ./render-service/dist
COPY --from=build /app/render-service/package.json ./render-service/package.json

# 服务版本进Redis，用于判断"换了版本→所有页面都要重渲染"。由CI用镜像tag注入。
ARG VERSION=0.0.0
ENV RENDER_SERVICE_VERSION=${VERSION}

ENV PORT=3000
ENV HOST=0.0.0.0

USER node
EXPOSE 3000
WORKDIR /app/render-service

HEALTHCHECK --interval=30s --timeout=3s --start-period=15s --retries=3 \
	CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "dist/rsc/index.js"]

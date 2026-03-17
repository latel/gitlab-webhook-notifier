# ── 阶段 1: 安装依赖 ──
FROM node:22-alpine AS deps
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

# ── 阶段 2: 构建 ──
FROM node:22-alpine AS builder
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# 使用占位符作为 basePath，容器启动时 entrypoint 会替换为运行时值
ENV NEXT_PUBLIC_BASE_PATH="__GWHN_BASE_PATH__"
ENV NEXT_TELEMETRY_DISABLED=1

RUN npm run build

# ── 阶段 3: 生产镜像 ──
FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

# 创建非 root 用户
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

# 复制构建产物
COPY --from=builder /app/public ./public
COPY --from=builder /app/package.json ./package.json

# standalone 输出已包含所需的 node_modules
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# 保留一份只读模板（含占位符），供 entrypoint 每次启动时复制使用
RUN cp -a .next .next.orig

# 复制 webhook 示例数据
COPY --from=builder /app/webhook-samples ./webhook-samples

# 复制启动脚本
COPY docker-entrypoint.sh ./docker-entrypoint.sh
RUN chmod +x ./docker-entrypoint.sh

# 创建日志和配置挂载点
RUN mkdir -p /app/logs && chown nextjs:nodejs /app/logs

USER nextjs

EXPOSE 3000

ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

ENTRYPOINT ["./docker-entrypoint.sh"]

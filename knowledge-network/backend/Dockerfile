# ============================================
# 后端 Dockerfile（独立部署模式）
# 多阶段构建：编译阶段 + 运行阶段
# 适用于前后端分离部署场景
# ============================================

# ---- 阶段 1：编译构建 ----
FROM node:20-alpine AS build
WORKDIR /app
# 先复制依赖文件（利用缓存）
COPY package*.json ./
# 安装全部依赖
RUN npm ci
# TypeScript 配置
COPY tsconfig.json ./
# 源代码
COPY src ./src
# TypeScript → JavaScript
RUN npm run build
# 移除 devDependencies（减小镜像体积）
RUN npm ci --omit=dev

# ---- 阶段 2：运行镜像 ----
FROM node:20-alpine
WORKDIR /app
# 编译产物
COPY --from=build /app/dist ./dist
# 生产依赖
COPY --from=build /app/node_modules ./node_modules
COPY package*.json ./
# 创建数据库目录
RUN mkdir -p /app/data
EXPOSE 3001
CMD ["node", "dist/index.js"]

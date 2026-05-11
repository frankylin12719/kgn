# ============================================
# 前端 Dockerfile（独立部署模式）
# 使用 Vite 构建后通过 serve 托管静态文件
# 适用于前后端分离部署场景
# ============================================

# ---- 阶段 1：Vite 构建 ----
FROM node:20-alpine AS build
WORKDIR /app
# 先复制依赖文件（利用缓存）
COPY package*.json ./
# 安装依赖
RUN npm ci
COPY tsconfig.json vite.config.ts index.html ./
# 源代码
COPY src ./src
# Vite 编译 → dist 目录
RUN npm run build

# ---- 阶段 2：静态文件服务 ----
FROM node:20-alpine
WORKDIR /app
# 编译产物
COPY --from=build /app/dist ./dist
# 全局安装 serve 静态文件服务器
RUN npm install -g serve
EXPOSE 5173
CMD ["serve", "-s", "dist", "-l", "5173"]

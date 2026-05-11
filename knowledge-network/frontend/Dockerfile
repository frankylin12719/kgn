# ============================================
# 前端 Dockerfile（独立部署模式）
# 使用 Vite 构建后通过 serve 托管静态文件
# 适用于前后端分离部署场景
# ============================================

# ---- 阶段 1：Vite 构建 ----
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./                         # 先复制依赖文件（利用缓存）
RUN npm ci                                    # 安装依赖
COPY tsconfig.json vite.config.ts index.html ./
COPY src ./src                                # 源代码
RUN npm run build                             # Vite 编译 → dist 目录

# ---- 阶段 2：静态文件服务 ----
FROM node:20-alpine
WORKDIR /app
COPY --from=build /app/dist ./dist            # 编译产物
RUN npm install -g serve                      # 全局安装 serve 静态文件服务器
EXPOSE 5173                                    # 前端服务端口
CMD ["serve", "-s", "dist", "-l", "5173"]     # 启动静态文件服务（SPA 模式）

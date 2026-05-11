# ============================================
# 后端 Dockerfile（独立部署模式）
# 多阶段构建：编译阶段 + 运行阶段
# 适用于前后端分离部署场景
# ============================================

# ---- 阶段 1：编译构建 ----
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./                         # 先复制依赖文件（利用缓存）
RUN npm ci                                    # 安装全部依赖
COPY tsconfig.json ./                         # TypeScript 配置
COPY src ./src                                # 源代码
RUN npm run build                             # TypeScript → JavaScript
RUN npm ci --omit=dev                         # 移除 devDependencies（减小镜像体积）

# ---- 阶段 2：运行镜像 ----
FROM node:20-alpine
WORKDIR /app
COPY --from=build /app/dist ./dist            # 编译产物
COPY --from=build /app/node_modules ./node_modules  # 生产依赖
COPY package*.json ./
RUN mkdir -p /app/data                        # 创建数据库目录
EXPOSE 3001                                    # API 服务端口
CMD ["node", "dist/index.js"]                  # 启动服务

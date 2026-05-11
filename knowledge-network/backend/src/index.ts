/**
 * 知识网络 - 后端服务入口
 * Knowledge Network - Backend API Server Entry
 *
 * 使用 Express.js 构建 RESTful API，提供服务：
 * - 节点管理（知识节点的增删改查）
 * - 边管理（节点之间的连接关系）
 * - 标签管理（分类标签系统）
 * - 数据导入导出
 * - 生产环境下托管前端静态资源
 */

import express from 'express';
import cors from 'cors';
import path from 'path';
import nodesRouter from './routes/nodes';   // 节点路由
import edgesRouter from './routes/edges';   // 边（连接）路由
import tagsRouter from './routes/tags';     // 标签路由
import ioRouter from './routes/io';         // 导入导出路由
import { closeDb } from './database';       // 数据库关闭函数

const app = express();
const PORT = process.env.PORT || 3001;      // 服务端口，默认 3001

// ============================================
// 中间件配置
// ============================================
app.use(cors());                              // 允许跨域请求
app.use(express.json({ limit: '50mb' }));     // 解析 JSON 请求体，最大 50MB（用于大文件导入）
app.use(express.urlencoded({ extended: true })); // 解析 URL 编码请求体

// ============================================
// API 路由注册
// ============================================
app.use('/api/nodes', nodesRouter);   // /api/nodes/*    节点相关操作
app.use('/api/edges', edgesRouter);   // /api/edges/*    边/连接相关操作
app.use('/api/tags', tagsRouter);     // /api/tags/*     标签相关操作
app.use('/api/io', ioRouter);         // /api/io/*       导入导出操作

// ============================================
// 健康检查端点（用于 Docker 健康检测和监控）
// ============================================
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ============================================
// 生产环境下托管前端静态资源
// 当使用 all-in-one 部署模式时，后端同时提供前端页面
// ============================================
const frontendPath = path.join(__dirname, '..', 'public');
app.use(express.static(frontendPath));
app.get('*', (_req, res) => {
  res.sendFile(path.join(frontendPath, 'index.html'), (err) => {
    if (err) {
      // 如果前端文件不存在（开发模式），返回 API 提示信息
      res.status(200).json({ message: 'Knowledge Network API is running' });
    }
  });
});

// ============================================
// 启动服务
// ============================================
const server = app.listen(PORT, () => {
  console.log(`🚀 Knowledge Network API running on http://localhost:${PORT}`);
});

// ============================================
// 优雅关闭（Graceful Shutdown）
// 捕获 SIGINT（Ctrl+C）和 SIGTERM（Docker 停止）信号
// 正确关闭数据库连接和 HTTP 服务，防止数据丢失
// ============================================
process.on('SIGINT', () => {
  console.log('\nShutting down...');
  closeDb();
  server.close(() => process.exit(0));
});

process.on('SIGTERM', () => {
  closeDb();
  server.close(() => process.exit(0));
});

export default app;

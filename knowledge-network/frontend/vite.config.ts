/**
 * Vite 构建配置
 * Vite Build Configuration
 *
 * 配置要点：
 * - React 插件支持（JSX Transform）
 * - 开发代理：/api 请求转发到后端 (localhost:3001)
 * - 生产构建输出到 dist 目录
 */

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],                          // React JSX 转换和 HMR
  server: {
    port: 5173,                                // 开发服务器端口
    proxy: {
      '/api': {                               // API 请求代理转发
        target: 'http://localhost:3001',       // 后端地址
        changeOrigin: true,                    // 修改请求头中的 Origin
      },
    },
  },
  build: {
    outDir: 'dist',                            // 构建输出目录
    sourcemap: true,                           // 生成 source map（便于调试）
  },
});

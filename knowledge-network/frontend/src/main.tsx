/**
 * 知识网络 - 前端入口
 * React 18 应用挂载点
 */

import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';              // 主应用组件
import './styles/index.css';          // 全局暗色主题样式

// 创建 React 根节点并渲染应用
// StrictMode 用于开发模式下检测潜在问题
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

/**
 * 知识网络 - API 客户端模块
 * API Client Module
 *
 * 封装所有与后端 REST API 的通信逻辑：
 * - 统一的请求/响应处理（JSON 格式）
 * - 自动错误检测与异常抛出
 * - 类型安全的接口定义
 */

import type { KnowledgeNode, KnowledgeEdge, Tag, ApiResponse } from '../types';

/** API 基础路径，开发模式下通过 Vite 代理转发到后端 */
const BASE_URL = '/api';

/**
 * 通用请求函数
 * 封装 fetch API，统一处理 JSON 序列化、错误检测
 * @param url   - API 路径（不含 BASE_URL 前缀）
 * @param options - fetch 配置项（method, body 等）
 * @returns 解析后的响应数据
 */
async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${url}`, {
    headers: { 'Content-Type': 'application/json' },  // 默认 JSON 请求头
    ...options,                                         // 合并自定义配置
  });
  const json: ApiResponse<T> = await res.json();
  if (!json.success) {
    throw new Error(json.error || 'Request failed');    // 后端返回错误时抛出异常
  }
  return json.data;
}

// ============================================
// API 方法集合（按领域分组）
// ============================================
export const api = {
  // ---- 节点（Nodes） ----
  /** 获取所有节点列表 */
  getNodes: () => request<KnowledgeNode[]>('/nodes'),
  /** 获取单个节点详情（含标签和连接边） */
  getNode: (id: string) => request<KnowledgeNode & { tags: Tag[]; edges: KnowledgeEdge[] }>(`/nodes/${id}`),
  /** 创建新节点 */
  createNode: (data: Partial<KnowledgeNode>) =>
    request<KnowledgeNode>('/nodes', { method: 'POST', body: JSON.stringify(data) }),
  /** 更新已有节点 */
  updateNode: (id: string, data: Partial<KnowledgeNode>) =>
    request<KnowledgeNode>(`/nodes/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  /** 删除节点（外键级联删除关联边和标签） */
  deleteNode: (id: string) =>
    request<void>(`/nodes/${id}`, { method: 'DELETE' }),
  /** 给节点添加标签 */
  addNodeTag: (nodeId: string, tagId: string) =>
    request<Tag[]>(`/nodes/${nodeId}/tags`, { method: 'POST', body: JSON.stringify({ tagId }) }),
  /** 移除节点的标签 */
  removeNodeTag: (nodeId: string, tagId: string) =>
    request<void>(`/nodes/${nodeId}/tags/${tagId}`, { method: 'DELETE' }),
  /** 全文搜索节点（搜索标题、内容、标签名） */
  searchNodes: (query: string) =>
    request<KnowledgeNode[]>(`/nodes/search/all?q=${encodeURIComponent(query)}`),

  // ---- 连接边（Edges） ----
  /** 获取所有连接边列表 */
  getEdges: () => request<KnowledgeEdge[]>('/edges'),
  /** 创建新的节点连接 */
  createEdge: (sourceId: string, targetId: string, label?: string) =>
    request<KnowledgeEdge>('/edges', { method: 'POST', body: JSON.stringify({ sourceId, targetId, label }) }),
  /** 删除连接边 */
  deleteEdge: (id: string) =>
    request<void>(`/edges/${id}`, { method: 'DELETE' }),

  // ---- 标签（Tags） ----
  /** 获取所有标签列表（含节点计数） */
  getTags: () => request<Tag[]>('/tags'),
  /** 创建新标签 */
  createTag: (name: string, color?: string) =>
    request<Tag>('/tags', { method: 'POST', body: JSON.stringify({ name, color }) }),
  /** 删除标签 */
  deleteTag: (id: string) =>
    request<void>(`/tags/${id}`, { method: 'DELETE' }),

  // ---- 导入/导出（Import/Export） ----
  /** 导出整个知识网络为 JSON */
  exportData: () => request<any>('/io/export'),
  /** 从 JSON 数据导入知识网络
   * @param data  - 导入数据
   * @param merge - 是否合并模式（false=替换现有数据） */
  importData: (data: any, merge?: boolean) =>
    request<any>('/io/import', { method: 'POST', body: JSON.stringify({ ...data, merge }) }),
};

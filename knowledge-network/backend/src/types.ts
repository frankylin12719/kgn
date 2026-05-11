/**
 * 知识网络 - 类型定义
 * Knowledge Network - Type Definitions
 *
 * 定义后端共享的数据模型类型，包括：
 *   - KnowledgeNode: 知识节点
 *   - KnowledgeEdge: 节点连接边
 *   - Tag: 分类标签
 *   - NodeTag: 节点-标签关联
 *   - SearchResult: 搜索结果
 */

/** 知识节点 */
export interface KnowledgeNode {
  id: string;           // UUID 唯一标识
  title: string;        // 节点标题
  content: string;      // Markdown 格式内容
  htmlContent?: string;  // 渲染后的 HTML（由后端 marked 生成）
  color: string;        // 节点颜色（十六进制）
  x: number;            // 图谱画布 X 坐标
  y: number;            // 图谱画布 Y 坐标
  createdAt: string;    // 创建时间
  updatedAt: string;    // 更新时间
}

/** 连接边（有向关系） */
export interface KnowledgeEdge {
  id: string;           // UUID 唯一标识
  sourceId: string;     // 源节点 ID
  targetId: string;     // 目标节点 ID
  label: string;        // 关系描述标签
  createdAt: string;    // 创建时间
}

/** 标签 */
export interface Tag {
  id: string;           // UUID 唯一标识
  name: string;         // 标签名称
  color: string;        // 标签颜色
  createdAt: string;    // 创建时间
}

/** 节点-标签关联 */
export interface NodeTag {
  nodeId: string;       // 节点 ID
  tagId: string;        // 标签 ID
}

/** 搜索结果 */
export interface SearchResult {
  node: KnowledgeNode;  // 匹配到的节点
  tags: Tag[];          // 节点关联的标签
  connections: number;  // 节点的连接数
}

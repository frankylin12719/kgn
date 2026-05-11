/**
 * 知识网络 - 前端类型定义
 * Frontend Type Definitions
 *
 * 定义前端组件使用的数据模型类型，包括：
 *   - KnowledgeNode:  知识节点（与后端 KnowledgeNode 对应）
 *   - KnowledgeEdge:   连接边
 *   - Tag:             分类标签
 *   - ApiResponse:     统一 API 响应格式
 *   - VisNode/VisEdge: vis-network 图谱库的数据格式
 */

/** 知识节点 */
export interface KnowledgeNode {
  id: string;              // UUID 唯一标识
  title: string;           // 节点标题
  content: string;         // Markdown 格式内容
  htmlContent?: string;    // 后端渲染的 HTML（用于预览）
  color: string;           // 节点颜色（十六进制）
  x: number;               // 图谱画布 X 坐标
  y: number;               // 图谱画布 Y 坐标
  created_at: string;      // 创建时间
  updated_at: string;      // 更新时间
  connection_count?: number;  // 连接数（来自 API 聚合）
  tags?: Tag[];               // 关联标签列表
}

/** 连接边（有向关系） */
export interface KnowledgeEdge {
  id: string;              // UUID 唯一标识
  source_id: string;       // 源节点 ID
  target_id: string;       // 目标节点 ID
  label: string;           // 关系描述标签
  source_title?: string;   // 源节点标题（来自 JOIN 查询）
  target_title?: string;   // 目标节点标题（来自 JOIN 查询）
  created_at: string;      // 创建时间
}

/** 标签 */
export interface Tag {
  id: string;              // UUID 唯一标识
  name: string;            // 标签名称
  color: string;           // 标签颜色
  node_count?: number;     // 关联节点数量（来自 API 聚合）
  created_at: string;      // 创建时间
}

/** 统一 API 响应格式 */
export interface ApiResponse<T> {
  success: boolean;        // 请求是否成功
  data: T;                 // 响应数据
  error?: string;          // 错误信息（仅失败时存在）
}

/** vis-network 图谱数据 */
export interface GraphData {
  nodes: VisNode[];        // 图谱节点
  edges: VisEdge[];        // 图谱边
}

/** vis-network 节点格式 */
export interface VisNode {
  id: string;              // 节点 ID
  label: string;           // 显示文本
  title?: string;          // 悬停提示（HTML）
  color?: string | {       // 节点颜色（支持复杂配置）
    background: string;
    border: string;
    highlight?: { background: string; border: string };
  };
  x?: number;              // 初始 X 坐标
  y?: number;              // 初始 Y 坐标
  font?: { size: number; face: string };  // 字体样式
  borderWidth?: number;    // 边框宽度
}

/** vis-network 边格式 */
export interface VisEdge {
  id: string;              // 边 ID
  from: string;            // 起点节点 ID
  to: string;              // 终点节点 ID
  label?: string;          // 边标签
  arrows?: string;         // 箭头方向（'to'=目标端箭头）
  color?: string;          // 边颜色
  width?: number;          // 边宽度
  smooth?: { enabled: boolean; type: string; roundness: number };  // 平滑曲线配置
  font?: { size: number; align: string };         // 标签字体
}

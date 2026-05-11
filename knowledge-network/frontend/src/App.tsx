/**
 * 知识网络 - 主应用组件
 * Knowledge Network - Main Application Component
 *
 * 作为应用的根组件，负责：
 * - 全局状态管理（节点、边、标签、搜索、编辑状态）
 * - 协调各子组件之间的数据流和事件
 * - 提供 Toast 消息通知系统
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { api } from './api/client';
import type { KnowledgeNode, KnowledgeEdge, Tag } from './types';
import GraphView from './components/GraphView';       // 力导向图谱可视化
import NodeEditor from './components/NodeEditor';     // 节点编辑器弹窗
import SearchBar from './components/SearchBar';       // 搜索栏
import TagManager from './components/TagManager';     // 标签管理器弹窗
import ImportExport from './components/ImportExport'; // 导入导出弹窗

/** Toast 消息通知类型 */
export interface Toast {
  id: number;
  type: 'success' | 'error' | 'info';
  message: string;
}

/** 节点可选颜色方案 */
const COLORS = ['#6C5CE7', '#00CEC9', '#FDCA6E', '#FF7675', '#74B9FF', '#A29BFE', '#55EFC4', '#FAB1A0'];

export default function App() {
  // ============================================
  // 核心数据状态
  // ============================================
  const [nodes, setNodes] = useState<KnowledgeNode[]>([]);          // 所有知识节点
  const [edges, setEdges] = useState<KnowledgeEdge[]>([]);          // 所有连接边
  const [tags, setTags] = useState<Tag[]>([]);                      // 所有标签

  // ============================================
  // UI 交互状态
  // ============================================
  const [selectedNode, setSelectedNode] = useState<KnowledgeNode | null>(null);  // 当前选中的节点
  const [selectedEdge, setSelectedEdge] = useState<KnowledgeEdge | null>(null);  // 当前选中的边
  const [showNodeEditor, setShowNodeEditor] = useState(false);                   // 是否显示节点编辑器
  const [showTagManager, setShowTagManager] = useState(false);                   // 是否显示标签管理器
  const [showImportExport, setShowImportExport] = useState(false);               // 是否显示导入导出
  const [editingNode, setEditingNode] = useState<KnowledgeNode | null>(null);    // 正在编辑的节点（null=新建）
  const [edgeMode, setEdgeMode] = useState(false);             // 是否处于连线模式
  const [edgeSource, setEdgeSource] = useState<string | null>(null);  // 连线模式的源节点 ID
  const [searchResults, setSearchResults] = useState<KnowledgeNode[] | null>(null); // 搜索结果

  // ============================================
  // Toast 消息通知系统
  // 使用递增 ID 确保消息唯一性，3 秒后自动消失
  // ============================================
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);

  const addToast = useCallback((type: Toast['type'], message: string) => {
    const id = ++toastId.current;
    setToasts(prev => [...prev, { id, type, message }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3000);
  }, []);

  // ============================================
  // 数据加载
  // 组件挂载时通过 API 并行加载所有数据
  // ============================================
  const loadData = useCallback(async () => {
    try {
      const [nodesData, edgesData, tagsData] = await Promise.all([
        api.getNodes(),
        api.getEdges(),
        api.getTags(),
      ]);
      setNodes(nodesData);
      setEdges(edgesData);
      setTags(tagsData);
    } catch (err: any) {
      addToast('error', 'Failed to load data: ' + err.message);
    }
  }, [addToast]);

  useEffect(() => { loadData(); }, [loadData]);

  // ============================================
  // 节点操作
  // ============================================

  /** 创建新节点 - 随机位置让节点分散在图谱中 */
  const handleCreateNode = async (data: { title: string; content: string; color: string }) => {
    try {
      const newNode = await api.createNode({
        ...data,
        x: Math.random() * 400 + 200,   // X 坐标随机范围 200-600
        y: Math.random() * 300 + 150,   // Y 坐标随机范围 150-450
      });
      addToast('success', `Node "${data.title}" created`);
      await loadData();
      setShowNodeEditor(false);
      setSelectedNode(newNode);
    } catch (err: any) {
      addToast('error', err.message);
    }
  };

  /** 更新已有节点 */
  const handleUpdateNode = async (id: string, data: { title: string; content: string; color: string }) => {
    try {
      await api.updateNode(id, data);
      addToast('success', 'Node updated');
      await loadData();
      setShowNodeEditor(false);
      setEditingNode(null);
    } catch (err: any) {
      addToast('error', err.message);
    }
  };

  /** 删除节点 - 确认对话框防止误操作 */
  const handleDeleteNode = async (id: string) => {
    if (!confirm('Delete this node and all its connections?')) return;
    try {
      await api.deleteNode(id);
      addToast('info', 'Node deleted');
      setSelectedNode(null);
      setEditingNode(null);
      setShowNodeEditor(false);
      await loadData();
    } catch (err: any) {
      addToast('error', err.message);
    }
  };

  // ============================================
  // 连线模式操作
  // 连线模式：先点击源节点，再点击目标节点，自动创建连接
  // ============================================
  const handleEdgeMode = () => {
    if (edgeMode) {
      setEdgeMode(false);
      setEdgeSource(null);
      return;
    }
    setEdgeMode(true);
    setEdgeSource(null);
    addToast('info', 'Click a source node, then a target node to connect');
  };

  const handleNodeClickInEdgeMode = async (nodeId: string) => {
    if (!edgeMode) return;
    if (!edgeSource) {
      // 第一步：选择源节点
      setEdgeSource(nodeId);
      addToast('info', 'Now click a target node to connect');
    } else if (edgeSource !== nodeId) {
      // 第二步：选择目标节点，创建连接
      try {
        await api.createEdge(edgeSource, nodeId);
        addToast('success', 'Connection created');
        await loadData();
      } catch (err: any) {
        addToast('error', err.message);
      }
      setEdgeMode(false);
      setEdgeSource(null);
    }
  };

  /** 删除连接边 */
  const handleDeleteEdge = async (id: string) => {
    try {
      await api.deleteEdge(id);
      addToast('info', 'Connection removed');
      setSelectedEdge(null);
      await loadData();
    } catch (err: any) {
      addToast('error', err.message);
    }
  };

  // ============================================
  // 节点/边选择操作
  // ============================================
  const handleSelectNode = async (nodeId: string) => {
    // 如果处于连线模式，执行连线操作
    if (edgeMode) {
      handleNodeClickInEdgeMode(nodeId);
      return;
    }
    try {
      const node = await api.getNode(nodeId);  // 获取完整节点信息
      setSelectedNode(node);
      setSelectedEdge(null);
    } catch (err: any) {
      addToast('error', err.message);
    }
  };

  const handleSelectEdge = (edgeId: string) => {
    const edge = edges.find(e => e.id === edgeId);
    if (edge) {
      setSelectedEdge(edge);
      setSelectedNode(null);
    }
  };

  // ============================================
  // 标签操作
  // ============================================
  const handleAddTagToNode = async (nodeId: string, tagId: string) => {
    try {
      await api.addNodeTag(nodeId, tagId);
      await loadData();
      if (selectedNode) {
        const updated = await api.getNode(nodeId);
        setSelectedNode(updated);
      }
    } catch (err: any) {
      addToast('error', err.message);
    }
  };

  const handleRemoveTagFromNode = async (nodeId: string, tagId: string) => {
    try {
      await api.removeNodeTag(nodeId, tagId);
      await loadData();
      if (selectedNode) {
        const updated = await api.getNode(nodeId);
        setSelectedNode(updated);
      }
    } catch (err: any) {
      addToast('error', err.message);
    }
  };

  // ============================================
  // 搜索操作
  // 空查询清空搜索结果
  // ============================================
  const handleSearch = async (query: string) => {
    if (!query.trim()) {
      setSearchResults(null);
      return;
    }
    try {
      const results = await api.searchNodes(query);
      setSearchResults(results);
    } catch (err: any) {
      addToast('error', err.message);
    }
  };

  // ============================================
  // 渲染
  // 布局：左侧边栏 + 右侧主区域
  // 主区域根据选中状态显示：图谱 / 节点详情 / 边详情
  // ============================================
  return (
    <div className="app-container">
      {/* ===== 左侧边栏 ===== */}
      <div className="sidebar">
        {/* 应用标题 */}
        <div className="app-header">
          <h1>🧠 Knowledge Network</h1>
          <div className="subtitle">知识网络 · Personal Knowledge Graph</div>
        </div>

        {/* 搜索栏 */}
        <SearchBar
          onSearch={handleSearch}
          results={searchResults}
          onSelectResult={(id) => {
            handleSelectNode(id);
            setSearchResults(null);
          }}
          onClear={() => setSearchResults(null)}
        />

        {/* 工具栏按钮 */}
        <div className="toolbar">
          <button
            className={`btn ${edgeMode ? 'btn-primary' : ''}`}
            onClick={handleEdgeMode}
            title={edgeMode ? 'Exit edge mode' : 'Connect nodes'}
          >
            {edgeMode ? '✕ Cancel' : '🔗 Connect'}
          </button>
          <button
            className="btn"
            onClick={() => { setEditingNode(null); setShowNodeEditor(true); }}
          >
            ＋ New Node
          </button>
          <button className="btn" onClick={() => setShowTagManager(true)}>
            🏷 Tags
          </button>
          <button className="btn" onClick={() => setShowImportExport(true)}>
            📂 Import/Export
          </button>
        </div>

        {/* 连线模式提示横幅 */}
        {edgeMode && (
          <div className="edge-mode-banner">
            {edgeSource ? '⬤ Click target node to connect' : '⬤ Click source node'}
          </div>
        )}

        {/* 标签列表概览 */}
        <div className="tags-section">
          <div className="section-title">Tags</div>
          <div className="tags-list">
            {tags.length === 0 ? (
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>No tags yet</span>
            ) : (
              tags.map(tag => (
                <span
                  key={tag.id}
                  className="tag-chip"
                  style={{ background: tag.color + '22', color: tag.color }}
                  title={`${tag.name} (${tag.node_count || 0} nodes)`}
                >
                  {tag.name}
                </span>
              ))
            )}
          </div>
        </div>

        {/* 节点列表 */}
        <div className="node-list">
          <div className="section-title">Nodes ({nodes.length})</div>
          {nodes.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 20, color: 'var(--text-muted)', fontSize: 13 }}>
              No nodes yet. Click "+ New Node" to start.
            </div>
          ) : (
            nodes.map(node => (
              <div
                key={node.id}
                className={`node-card ${selectedNode?.id === node.id ? 'selected' : ''}`}
                onClick={() => handleSelectNode(node.id)}
              >
                <div className="card-header">
                  <span className="node-dot" style={{ background: node.color }} />
                  <span className="node-title">{node.title}</span>
                </div>
                <div className="node-meta">
                  <span>🔗 {node.connection_count || 0}</span>
                  <span>{new Date(node.updated_at).toLocaleDateString()}</span>
                </div>
                {node.tags && node.tags.length > 0 && (
                  <div className="tags-row">
                    {node.tags.map((t: any) => (
                      <span key={t.id} className="tag-badge" style={{ background: t.color }}>
                        {t.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* ===== 右侧主区域 ===== */}
      <div className="main-area">
        {/* 选中节点时 - 显示节点详情 */}
        {selectedNode ? (
          <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            {/* 节点操作工具栏 */}
            <div className="toolbar">
              <button className="btn" onClick={() => { setEditingNode(selectedNode); setShowNodeEditor(true); }}>
                ✏️ Edit
              </button>
              <button className="btn btn-danger" onClick={() => handleDeleteNode(selectedNode.id)}>
                🗑 Delete
              </button>
              <button className="btn" onClick={() => setSelectedNode(null)}>
                ✕ Close
              </button>
            </div>

            {/* 节点内容 */}
            <div style={{ flex: 1, overflow: 'auto', padding: 24 }}>
              {/* 标题和颜色标识 */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
                <span style={{ width: 14, height: 14, borderRadius: '50%', background: selectedNode.color }} />
                <h2 style={{ fontSize: 22, fontWeight: 600 }}>{selectedNode.title}</h2>
              </div>

              {/* 标签列表和添加标签下拉框 */}
              {selectedNode.tags && selectedNode.tags.length > 0 && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 16 }}>
                  {selectedNode.tags.map(tag => (
                    <span
                      key={tag.id}
                      className="tag-chip"
                      style={{ background: tag.color + '22', color: tag.color }}
                    >
                      {tag.name}
                      <span className="remove" onClick={() => handleRemoveTagFromNode(selectedNode.id, tag.id)}>×</span>
                    </span>
                  ))}
                </div>
              )}

              {/* 添加标签下拉框 */}
              <div style={{ marginBottom: 12 }}>
                <select
                  style={{
                    padding: '6px 10px', borderRadius: 'var(--radius-sm)',
                    background: 'var(--bg-input)', color: 'var(--text-primary)',
                    border: '1px solid var(--border)', fontSize: 12,
                  }}
                  value=""
                  onChange={(e) => {
                    if (e.target.value) handleAddTagToNode(selectedNode.id, e.target.value);
                    e.target.value = '';
                  }}
                >
                  <option value="">+ Add tag...</option>
                  {tags.filter(t => !selectedNode.tags?.find(nt => nt.id === t.id)).map(tag => (
                    <option key={tag.id} value={tag.id}>{tag.name}</option>
                  ))}
                </select>
              </div>

              {/* Markdown 渲染内容 */}
              <div
                className="markdown-preview"
                style={{ maxHeight: 'none' }}
                dangerouslySetInnerHTML={{
                  __html: selectedNode.htmlContent || '<p style="color:var(--text-muted)">No content</p>'
                }}
              />

              {/* 连接列表 */}
              {(selectedNode as any).edges && (selectedNode as any).edges.length > 0 && (
                <div style={{ marginTop: 20 }}>
                  <div className="section-title">Connections</div>
                  {(selectedNode as any).edges.map((edge: KnowledgeEdge) => {
                    const isSource = edge.source_id === selectedNode.id;
                    const connectedTitle = isSource ? edge.target_title : edge.source_title;
                    return (
                      <div
                        key={edge.id}
                        style={{
                          padding: '8px 12px', background: 'var(--bg-tertiary)',
                          borderRadius: 'var(--radius-sm)', marginBottom: 6,
                          fontSize: 13, display: 'flex', alignItems: 'center',
                          justifyContent: 'space-between',
                        }}
                      >
                        <span>
                          {isSource ? '→' : '←'} {connectedTitle}
                          {edge.label && <span style={{ color: 'var(--text-muted)' }}> ({edge.label})</span>}
                        </span>
                        <button className="btn btn-sm btn-danger" onClick={() => handleDeleteEdge(edge.id)}>✕</button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : selectedEdge ? (
          /* 选中边时 - 显示边详情 */
          <div style={{ padding: 24 }}>
            <h3 style={{ marginBottom: 16 }}>Connection Details</h3>
            <p>From: <strong>{selectedEdge.source_title}</strong></p>
            <p>To: <strong>{selectedEdge.target_title}</strong></p>
            <p>Label: {selectedEdge.label || '(none)'}</p>
            <div style={{ marginTop: 16 }}>
              <button className="btn btn-danger" onClick={() => handleDeleteEdge(selectedEdge.id)}>
                🗑 Delete Connection
              </button>
              <button className="btn" style={{ marginLeft: 8 }} onClick={() => setSelectedEdge(null)}>
                ✕ Close
              </button>
            </div>
          </div>
        ) : (
          /* 默认状态 - 显示力导向图谱 */
          <>
            <GraphView
              nodes={nodes}
              edges={edges}
              onSelectNode={handleSelectNode}
              onSelectEdge={handleSelectEdge}
              edgeMode={edgeMode}
              edgeSource={edgeSource}
            />
            <div className="graph-hint">
              🖱 Drag to pan · Scroll to zoom · Click node to view details · Double-click to edit
            </div>
          </>
        )}
      </div>

      {/* ===== 弹窗组件（按需渲染） ===== */}

      {/* 节点编辑器弹窗 */}
      {showNodeEditor && (
        <NodeEditor
          node={editingNode}
          colors={COLORS}
          onSave={(data) => {
            if (editingNode) {
              handleUpdateNode(editingNode.id, data);
            } else {
              handleCreateNode(data);
            }
          }}
          onClose={() => { setShowNodeEditor(false); setEditingNode(null); }}
        />
      )}

      {/* 标签管理器弹窗 */}
      {showTagManager && (
        <TagManager
          tags={tags}
          onRefresh={loadData}
          onClose={() => setShowTagManager(false)}
          addToast={addToast}
        />
      )}

      {/* 导入导出弹窗 */}
      {showImportExport && (
        <ImportExport
          onRefresh={loadData}
          onClose={() => setShowImportExport(false)}
          addToast={addToast}
        />
      )}

      {/* Toast 消息通知容器 */}
      <div className="toast-container">
        {toasts.map(t => (
          <div key={t.id} className={`toast ${t.type}`}>{t.message}</div>
        ))}
      </div>
    </div>
  );
}

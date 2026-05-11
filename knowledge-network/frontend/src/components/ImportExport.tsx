/**
 * 导入导出组件
 * Import/Export Component
 *
 * 模态弹窗形式的数据导入导出界面：
 * - 导出：一键下载整个知识网络为 JSON 文件
 * - 导入：支持点击选择或拖拽 JSON 文件，预览数据后导入
 * - 支持合并模式（保留现有数据，追加导入）和替换模式（清空后导入）
 */

import React, { useState, useRef } from 'react';
import { api } from '../api/client';
import type { Toast } from '../App';

/** 组件 Props */
interface Props {
  onRefresh: () => void;                     // 导入后刷新数据
  onClose: () => void;                       // 关闭回调
  addToast: (type: Toast['type'], message: string) => void;  // 消息提示回调
}

export default function ImportExport({ onRefresh, onClose, addToast }: Props) {
  const [loading, setLoading] = useState(false);                                   // 加载状态
  const [dragOver, setDragOver] = useState(false);                                 // 拖拽悬停状态
  const [mergeMode, setMergeMode] = useState(false);                               // 合并模式开关
  const [importData, setImportData] = useState<any>(null);                         // 待导入数据
  const [preview, setPreview] = useState<{ nodes: number; edges: number; tags: number } | null>(null);  // 预览统计
  const fileInputRef = useRef<HTMLInputElement>(null);                             // 隐藏文件输入框引用

  /**
   * 导出知识网络为 JSON 文件
   * 通过创建临时 <a> 标签触发浏览器下载
   */
  const handleExport = async () => {
    try {
      setLoading(true);
      const data = await api.exportData();
      // 构建 JSON Blob 并触发下载
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `knowledge-network-export-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);              // 释放内存
      addToast('success', 'Knowledge network exported successfully');
    } catch (err: any) {
      addToast('error', 'Export failed: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  /**
   * 解析用户选择的 JSON 文件
   * 验证文件格式并生成预览统计
   */
  const handleFileSelect = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target?.result as string);
        if (!data.nodes) {
          addToast('error', 'Invalid file: no nodes found');
          return;
        }
        setImportData(data);
        setPreview({
          nodes: data.nodes?.length || 0,
          edges: data.edges?.length || 0,
          tags: data.allTags?.length || 0,
        });
      } catch {
        addToast('error', 'Invalid JSON file');
      }
    };
    reader.readAsText(file);
  };

  /** 执行数据导入 */
  const handleImport = async () => {
    if (!importData) return;
    try {
      setLoading(true);
      const stats = await api.importData(importData, mergeMode);
      addToast('success', `Imported: ${stats.nodes} nodes, ${stats.edges} edges, ${stats.tags} tags`);
      setImportData(null);
      setPreview(null);
      onRefresh();
    } catch (err: any) {
      addToast('error', 'Import failed: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  /** 清空导入状态并关闭弹窗 */
  const handleClearAndClose = () => {
    setImportData(null);
    setPreview(null);
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && handleClearAndClose()}>
      <div className="modal">
        <div className="modal-header">
          <h3>📂 Import / Export</h3>
          <button className="modal-close" onClick={handleClearAndClose}>✕</button>
        </div>
        <div className="modal-body">
          {/* ===== 导出区域 ===== */}
          <div style={{ marginBottom: 24 }}>
            <h4 style={{ marginBottom: 12, fontSize: 15 }}>Export Knowledge Network</h4>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>
              Download your entire knowledge network as a JSON file. Includes all nodes, connections, and tags.
            </p>
            <button className="btn btn-primary" onClick={handleExport} disabled={loading}>
              {loading ? '⏳ Exporting...' : '⬇ Download JSON'}
            </button>
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '20px 0' }} />

          {/* ===== 导入区域 ===== */}
          <div>
            <h4 style={{ marginBottom: 12, fontSize: 15 }}>Import Knowledge Network</h4>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>
              Import a previously exported knowledge network JSON file.
            </p>

            {/* 合并模式复选框 */}
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, cursor: 'pointer', fontSize: 13 }}>
              <input
                type="checkbox"
                checked={mergeMode}
                onChange={e => setMergeMode(e.target.checked)}
              />
              Merge with existing data (instead of replacing)
            </label>

            {/* 隐藏的文件选择输入框 */}
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              style={{ display: 'none' }}
              onChange={e => {
                const file = e.target.files?.[0];
                if (file) handleFileSelect(file);
              }}
            />

            {/* 拖拽上传区域 */}
            <div
              className={`drop-zone ${dragOver ? 'drag-over' : ''}`}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const file = e.dataTransfer.files[0];
                if (file) handleFileSelect(file);
              }}
            >
              {importData ? '✅ File loaded' : '📁 Click or drag & drop a JSON file here'}
            </div>

            {/* 导入预览统计 */}
            {preview && (
              <div style={{
                marginTop: 12,
                padding: 12,
                background: 'var(--bg-tertiary)',
                borderRadius: 'var(--radius-sm)',
                fontSize: 13,
              }}>
                <strong>Preview:</strong> {preview.nodes} nodes, {preview.edges} edges, {preview.tags} tags
              </div>
            )}

            {/* 导入操作按钮 */}
            {importData && (
              <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                <button className="btn btn-primary" onClick={handleImport} disabled={loading}>
                  {loading ? '⏳ Importing...' : '📥 Import Data'}
                </button>
                <button className="btn" onClick={() => { setImportData(null); setPreview(null); }}>
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

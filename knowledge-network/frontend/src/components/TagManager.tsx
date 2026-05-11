/**
 * 标签管理器组件
 * Tag Manager Component
 *
 * 模态弹窗形式的标签管理界面：
 * - 创建新标签（名称 + 颜色选择）
 * - 查看已有标签列表（含关联节点数量）
 * - 删除标签（确认对话框防止误操作）
 */

import React, { useState } from 'react';
import { api } from '../api/client';
import type { Tag } from '../types';
import type { Toast } from '../App';

/** 组件 Props */
interface Props {
  tags: Tag[];                                // 所有标签列表
  onRefresh: () => void;                      // 刷新数据回调
  onClose: () => void;                        // 关闭回调
  addToast: (type: Toast['type'], message: string) => void;  // 消息提示回调
}

/** 标签可选颜色方案 */
const TAG_COLORS = ['#E67E22', '#3498DB', '#2ECC71', '#9B59B6', '#F1C40F', '#E74C3C', '#1ABC9C', '#E91E63'];

export default function TagManager({ tags, onRefresh, onClose, addToast }: Props) {
  const [newName, setNewName] = useState('');                     // 新标签名称
  const [newColor, setNewColor] = useState(TAG_COLORS[0]);       // 新标签颜色

  /** 创建新标签 */
  const handleCreate = async () => {
    if (!newName.trim()) return;
    try {
      await api.createTag(newName.trim(), newColor);
      setNewName('');
      addToast('success', `Tag "${newName.trim()}" created`);
      onRefresh();
    } catch (err: any) {
      addToast('error', err.message);
    }
  };

  /** 删除标签（带确认） */
  const handleDelete = async (tag: Tag) => {
    if (!confirm(`Delete tag "${tag.name}"?`)) return;
    try {
      await api.deleteTag(tag.id);
      addToast('info', `Tag "${tag.name}" deleted`);
      onRefresh();
    } catch (err: any) {
      addToast('error', err.message);
    }
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h3>🏷 Tag Manager</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          {/* ---- 创建新标签区域 ---- */}
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', marginBottom: 20 }}>
            {/* 标签名输入 */}
            <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
              <label>New Tag Name</label>
              <input
                type="text"
                value={newName}
                onChange={e => setNewName(e.target.value)}
                placeholder="Tag name..."
                onKeyDown={e => e.key === 'Enter' && handleCreate()}  // 回车快速创建
              />
            </div>
            {/* 颜色选择器 */}
            <div style={{ marginBottom: 0 }}>
              <label style={{ display: 'block', fontSize: 13, color: 'var(--text-secondary)', marginBottom: 6 }}>
                Color
              </label>
              <div style={{ display: 'flex', gap: 4 }}>
                {TAG_COLORS.map(c => (
                  <span
                    key={c}
                    className="color-dot"
                    style={{
                      background: c,
                      width: 22,
                      height: 22,
                      borderWidth: newColor === c ? 2 : 1,   // 选中态加粗边框
                    }}
                    onClick={() => setNewColor(c)}
                  />
                ))}
              </div>
            </div>
            <button className="btn btn-primary btn-sm" onClick={handleCreate} style={{ height: 38 }}>
              Add
            </button>
          </div>

          {/* ---- 已有标签列表 ---- */}
          <div className="section-title">Existing Tags ({tags.length})</div>
          {tags.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: 13, textAlign: 'center', padding: 20 }}>
              No tags yet
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {tags.map(tag => (
                <div
                  key={tag.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '10px 14px',
                    background: 'var(--bg-tertiary)',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                  }}
                >
                  {/* 标签颜色圆点 */}
                  <span style={{
                    width: 12, height: 12, borderRadius: '50%', background: tag.color, flexShrink: 0,
                  }} />
                  {/* 标签名 */}
                  <span style={{ flex: 1, fontSize: 14, fontWeight: 500 }}>{tag.name}</span>
                  {/* 关联节点计数 */}
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {(tag as any).node_count || 0} nodes
                  </span>
                  {/* 删除按钮 */}
                  <button
                    className="btn btn-sm btn-danger"
                    onClick={() => handleDelete(tag)}
                    title="Delete tag"
                  >
                    🗑
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

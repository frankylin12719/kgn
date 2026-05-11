/**
 * 节点编辑器组件
 * Node Editor Component
 *
 * 用于创建新节点或编辑已有节点的模态弹窗：
 * - 标题输入、Markdown 内容编辑、颜色选择
 * - 内置 Markdown 实时预览（客户端渲染）
 * - 模态遮罩层点击关闭
 */

import React, { useState } from 'react';
import type { KnowledgeNode } from '../types';

/** 组件 Props */
interface Props {
  node: KnowledgeNode | null;              // null=新建模式，非null=编辑模式
  colors: string[];                         // 可选颜色列表
  onSave: (data: { title: string; content: string; color: string }) => void;  // 保存回调
  onClose: () => void;                      // 关闭回调
}

export default function NodeEditor({ node, colors, onSave, onClose }: Props) {
  // 表单状态 - 编辑模式下预填现有值
  const [title, setTitle] = useState(node?.title || '');
  const [content, setContent] = useState(node?.content || '');
  const [color, setColor] = useState(node?.color || colors[0]);
  const [showPreview, setShowPreview] = useState(false);  // 是否显示 Markdown 预览

  /** 表单提交处理 */
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;              // 标题为必填项
    onSave({ title: title.trim(), content, color });
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h3>{node ? 'Edit Node' : 'Create New Node'}</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <form onSubmit={handleSubmit}>
            {/* 标题输入 */}
            <div className="form-group">
              <label>Title *</label>
              <input
                type="text"
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="Enter node title..."
                autoFocus
              />
            </div>

            {/* 颜色选择器 */}
            <div className="form-group">
              <label>Color</label>
              <div className="color-picker-row">
                {colors.map(c => (
                  <span
                    key={c}
                    className={`color-dot ${color === c ? 'active' : ''}`}
                    style={{ background: c }}
                    onClick={() => setColor(c)}
                  />
                ))}
              </div>
            </div>

            {/* Markdown 内容编辑/预览 */}
            <div className="form-group">
              <label>
                Content (Markdown)
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ marginLeft: 10, fontSize: 11 }}
                  onClick={() => setShowPreview(!showPreview)}
                >
                  {showPreview ? '✏️ Edit' : '👁 Preview'}
                </button>
              </label>
              {showPreview ? (
                <div
                  className="markdown-preview"
                  dangerouslySetInnerHTML={{
                    __html: content
                      ? renderMarkdown(content)
                      : '<p style="color:var(--text-muted)">Nothing to preview</p>'
                  }}
                />
              ) : (
                <textarea
                  value={content}
                  onChange={e => setContent(e.target.value)}
                  placeholder="# Heading&#10;&#10;Write your notes in **Markdown**...&#10;&#10;- List item&#10;- Another item&#10;&#10;> A quote or reference&#10;&#10;`inline code`"
                />
              )}
            </div>

            {/* 操作按钮 */}
            <div className="form-actions">
              <button type="button" className="btn" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={!title.trim()}>
                {node ? '💾 Save Changes' : '✨ Create Node'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

/**
 * 简易客户端 Markdown 渲染器
 * 避免在组件中引入 marked 库，仅支持常用语法
 * 支持：标题(H1-H3)、加粗、斜体、行内代码、引用块、无序列表
 */
function renderMarkdown(text: string): string {
  return text
    .replace(/&/g, '&amp;')                   // 转义 HTML 特殊字符
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    // 标题（注意顺序：先匹配 ###，再匹配 ##，最后匹配 #）
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    // 加粗 **text**
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    // 斜体 *text*
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    // 行内代码 `code`
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    // 引用块
    .replace(/^&gt; (.+)$/gm, '<blockquote>$1</blockquote>')
    // 无序列表
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    .replace(/(<li>.*<\/li>)/s, '<ul>$1</ul>')
    // 段落和换行
    .replace(/\n\n/g, '</p><p>')
    .replace(/\n/g, '<br/>');
}

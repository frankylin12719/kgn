/**
 * 搜索栏组件
 * Search Bar Component
 *
 * 提供即时搜索功能：
 * - 输入时实时发起后端全文搜索（标题、内容、标签名）
 * - 下拉结果列表展示匹配节点（颜色标识 + 连接数 + 标签）
 * - 点击结果跳转到对应节点详情
 * - 清空输入框时隐藏搜索结果
 */

import React, { useState } from 'react';
import type { KnowledgeNode } from '../types';

/** 组件 Props */
interface Props {
  onSearch: (query: string) => void;          // 搜索回调
  results: KnowledgeNode[] | null;            // null=隐藏结果, []或无结果, 非空=有结果
  onSelectResult: (id: string) => void;       // 选中搜索结果回调
  onClear: () => void;                        // 清空搜索回调
}

export default function SearchBar({ onSearch, results, onSelectResult, onClear }: Props) {
  const [query, setQuery] = useState('');

  /** 输入变化时触发搜索或清空 */
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setQuery(val);
    if (val.trim()) {
      onSearch(val);       // 有内容时搜索
    } else {
      onClear();           // 空内容时清空结果
    }
  };

  return (
    <div className="search-container">
      {/* 搜索输入框 */}
      <input
        type="text"
        className="search-input"
        placeholder="🔍 Search nodes by title, content or tags..."
        value={query}
        onChange={handleInputChange}
      />
      {/* 搜索结果下拉列表（仅当 results 不为 null 时显示） */}
      {results !== null && (
        <div className="search-results">
          {results.length === 0 ? (
            <div style={{ padding: 12, fontSize: 13, color: 'var(--text-muted)', textAlign: 'center' }}>
              No results found
            </div>
          ) : (
            results.map(node => (
              <div
                key={node.id}
                className="search-result-item"
                onClick={() => onSelectResult(node.id)}
              >
                {/* 节点颜色标识点 */}
                <span className="dot" style={{ background: node.color }} />
                <div className="info">
                  <div className="title">{node.title}</div>
                  <div className="meta">
                    🔗 {node.connection_count || 0} connections · {
                      node.tags && Array.isArray(node.tags) && node.tags.length > 0
                        ? `🏷 ${(node.tags as any[]).map((t: any) => t.name).join(', ')}`
                        : 'No tags'
                    }
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

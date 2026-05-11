/**
 * 数据导入导出路由模块
 * Import/Export Router
 *
 * 支持将知识网络完整导出为 JSON 文件，以及从 JSON 文件导入恢复：
 *   GET  /api/io/export  - 导出整个知识网络为 JSON
 *   POST /api/io/import  - 从 JSON 文件导入知识网络
 *
 * 导入支持两种模式：
 *   1. 替换模式（默认）：清空所有现有数据后导入
 *   2. 合并模式（merge=true）：保留现有数据，追加导入
 */

import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../database';

const router = Router();

/**
 * GET /api/io/export
 * 导出完整的知识网络数据为 JSON 格式
 * 包含所有节点（含标签信息）、连接边、标签定义
 * 响应头设置 Content-Disposition 让浏览器自动下载文件
 */
router.get('/export', (_req: Request, res: Response) => {
  try {
    const db = getDb();

    // 查询所有节点，同时通过子查询将每个节点的标签聚合为 JSON 数组
    const nodes = db.prepare(`
      SELECT n.*,
        (SELECT json_group_array(json_object('id', t.id, 'name', t.name, 'color', t.color))
         FROM tags t JOIN node_tags nt ON t.id = nt.tag_id WHERE nt.node_id = n.id) as tags
      FROM nodes n
    `).all() as any[];

    // 查询所有连接边（含节点标题）
    const edges = db.prepare(`
      SELECT e.*, sn.title as source_title, tn.title as target_title
      FROM edges e
      JOIN nodes sn ON e.source_id = sn.id
      JOIN nodes tn ON e.target_id = tn.id
    `).all();

    // 查询所有标签定义
    const tags = db.prepare('SELECT * FROM tags').all();

    // 构建导出数据结构
    const exportData = {
      exportedAt: new Date().toISOString(),  // 导出时间戳
      version: '1.0',                        // 数据格式版本号
      nodes: nodes.map(n => ({
        ...n,
        tags: JSON.parse(n.tags || '[]')     // 解析标签 JSON 字符串为数组
      })),
      edges,
      allTags: tags
    };

    // 设置响应头，让浏览器识别为下载文件
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', 'attachment; filename=knowledge-network-export.json');
    res.json(exportData);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/io/import
 * 从 JSON 数据导入知识网络
 *
 * @param merge - 是否合并模式（默认 false 为替换模式）
 *
 * 导入流程：
 *   1. 如果是替换模式，先清空所有现有数据
 *   2. 先导入标签（建立 ID 映射表）
 *   3. 再导入节点（含标签关联）
 *   4. 最后导入连接边（需要源/目标节点都已存在）
 *
 * 使用事务批量写入，确保数据一致性和性能
 */
router.post('/import', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const { nodes, edges, allTags, merge = false } = req.body;

    // 验证导入数据格式
    if (!nodes || !Array.isArray(nodes)) {
      return res.status(400).json({ success: false, error: 'Invalid import data: nodes required' });
    }

    // ID 映射表：旧 ID → 新 ID（用于关联边和标签）
    const idMap = new Map<string, string>();
    // 导入统计
    const stats = { nodes: 0, edges: 0, tags: 0 };

    // ========================================
    // 替换模式：清空所有现有数据
    // ========================================
    if (!merge) {
      db.exec('DELETE FROM node_tags; DELETE FROM edges; DELETE FROM nodes; DELETE FROM tags;');
    }

    // 预编译 SQL 语句（提升批量写入性能）
    const insertTag = db.prepare(
      'INSERT OR IGNORE INTO tags (id, name, color, created_at) VALUES (?, ?, ?, ?)'
    );
    const insertNodeTag = db.prepare(
      'INSERT OR IGNORE INTO node_tags (node_id, tag_id) VALUES (?, ?)'
    );

    // ========================================
    // 第一步：导入标签
    // 在事务中批量执行，确保原子性
    // ========================================
    if (allTags && Array.isArray(allTags)) {
      const insertAll = db.transaction(() => {
        for (const tag of allTags) {
          const newId = merge ? (tag.id || uuidv4()) : uuidv4();
          const now = new Date().toISOString();
          insertTag.run(newId, tag.name, tag.color || '#E67E22', tag.created_at || now);
          idMap.set(tag.id, newId);    // 记录 ID 映射
          stats.tags++;
        }
      });
      insertAll();
    }

    const insertNode = db.prepare(
      'INSERT OR REPLACE INTO nodes (id, title, content, color, x, y, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    const insertEdge = db.prepare(
      'INSERT OR IGNORE INTO edges (id, source_id, target_id, label, created_at) VALUES (?, ?, ?, ?, ?)'
    );

    // ========================================
    // 第二步：导入节点
    // 同时处理节点关联的标签
    // ========================================
    const importNodes = db.transaction(() => {
      for (const node of nodes) {
        const newId = merge ? (node.id || uuidv4()) : uuidv4();
        const now = new Date().toISOString();
        insertNode.run(
          newId, node.title, node.content || '', node.color || '#4A90D9',
          node.x || Math.random() * 800, node.y || Math.random() * 600,  // 无坐标时随机分布
          node.created_at || now, node.updated_at || now
        );
        idMap.set(node.id, newId);

        // 导入节点的标签关联
        if (node.tags && Array.isArray(node.tags)) {
          for (const tag of node.tags) {
            const mappedTagId = idMap.get(tag.id) || tag.id;
            insertNodeTag.run(newId, mappedTagId);
          }
        }
        stats.nodes++;
      }
    });
    importNodes();

    // ========================================
    // 第三步：导入连接边
    // 只导入源节点和目标节点都存在的边
    // ========================================
    if (edges && Array.isArray(edges)) {
      const importEdges = db.transaction(() => {
        for (const edge of edges) {
          const newId = merge ? (edge.id || uuidv4()) : uuidv4();
          const sourceId = idMap.get(edge.source_id) || edge.source_id;
          const targetId = idMap.get(edge.target_id) || edge.target_id;
          const now = new Date().toISOString();

          // 确保源和目标节点存在
          const s = db.prepare('SELECT id FROM nodes WHERE id = ?').get(sourceId);
          const t = db.prepare('SELECT id FROM nodes WHERE id = ?').get(targetId);
          if (s && t) {
            insertEdge.run(newId, sourceId, targetId, edge.label || '', edge.created_at || now);
            stats.edges++;
          }
        }
      });
      importEdges();
    }

    // 返回导入统计结果
    res.json({ success: true, data: stats });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;

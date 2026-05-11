/**
 * 连接边路由模块
 * Edges Router
 *
 * 管理知识节点之间的有向连接关系：
 *   GET    /api/edges      - 获取所有连接边
 *   POST   /api/edges      - 创建新连接
 *   DELETE /api/edges/:id  - 删除连接
 *
 * 约束条件：
 *   - 不能连接同一节点（自环）
 *   - 同一对节点之间不能重复连接
 */

import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../database';
import type { KnowledgeEdge } from '../types';

const router = Router();

/**
 * GET /api/edges
 * 获取所有连接边列表
 * 包含源节点和目标节点的标题，方便前端展示
 */
router.get('/', (_req: Request, res: Response) => {
  try {
    const db = getDb();
    const edges = db.prepare(`
      SELECT e.*, sn.title as source_title, tn.title as target_title
      FROM edges e
      JOIN nodes sn ON e.source_id = sn.id    -- 关联源节点
      JOIN nodes tn ON e.target_id = tn.id    -- 关联目标节点
      ORDER BY e.created_at DESC
    `).all();
    res.json({ success: true, data: edges });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/edges
 * 创建新的节点连接
 * 校验：源/目标必须存在、不能自连接、不能重复连接
 */
router.post('/', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const { sourceId, targetId, label = '' } = req.body;

    // 校验：源和目标 ID 均为必填
    if (!sourceId || !targetId) {
      return res.status(400).json({ success: false, error: 'sourceId and targetId are required' });
    }

    // 校验：不允许自连接
    if (sourceId === targetId) {
      return res.status(400).json({ success: false, error: 'Cannot connect a node to itself' });
    }

    // 校验：源节点和目标节点必须存在
    const source = db.prepare('SELECT id FROM nodes WHERE id = ?').get(sourceId);
    const target = db.prepare('SELECT id FROM nodes WHERE id = ?').get(targetId);
    if (!source || !target) {
      return res.status(404).json({ success: false, error: 'Source or target node not found' });
    }

    // 校验：防止重复连接
    const existing = db.prepare(
      'SELECT id FROM edges WHERE source_id = ? AND target_id = ?'
    ).get(sourceId, targetId);
    if (existing) {
      return res.status(409).json({ success: false, error: 'Edge already exists' });
    }

    const id = uuidv4();
    const now = new Date().toISOString();

    db.prepare(
      'INSERT INTO edges (id, source_id, target_id, label, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(id, sourceId, targetId, label, now);

    // 返回新创建的边（含关联节点标题）
    const edge = db.prepare(`
      SELECT e.*, sn.title as source_title, tn.title as target_title
      FROM edges e
      JOIN nodes sn ON e.source_id = sn.id
      JOIN nodes tn ON e.target_id = tn.id
      WHERE e.id = ?
    `).get(id);

    res.status(201).json({ success: true, data: edge });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * DELETE /api/edges/:id
 * 删除连接边
 */
router.delete('/:id', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const result = db.prepare('DELETE FROM edges WHERE id = ?').run(req.params.id);
    if (result.changes === 0) {
      return res.status(404).json({ success: false, error: 'Edge not found' });
    }
    res.json({ success: true, message: 'Edge deleted' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;

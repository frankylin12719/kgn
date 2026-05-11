/**
 * 标签路由模块
 * Tags Router
 *
 * 管理知识节点的分类标签系统：
 *   GET    /api/tags      - 获取所有标签列表
 *   POST   /api/tags      - 创建新标签
 *   DELETE /api/tags/:id  - 删除标签（级联删除关联关系）
 */

import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../database';
import type { Tag } from '../types';

const router = Router();

/**
 * GET /api/tags
 * 获取所有标签列表
 * 统计每个标签关联的节点数量
 */
router.get('/', (_req: Request, res: Response) => {
  try {
    const db = getDb();
    const tags = db.prepare(`
      SELECT t.*, COUNT(nt.node_id) as node_count    -- 统计关联节点数
      FROM tags t
      LEFT JOIN node_tags nt ON t.id = nt.tag_id     -- 左连接确保没有节点的标签也会出现
      GROUP BY t.id
      ORDER BY t.name                                 -- 按名称字母排序
    `).all();
    res.json({ success: true, data: tags });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/tags
 * 创建新标签
 * 标签名必须唯一，不允许重复创建
 */
router.post('/', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const { name, color = '#E67E22' } = req.body;

    // 验证标签名
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, error: 'Tag name is required' });
    }

    // 检查是否已存在同名标签
    const existing = db.prepare('SELECT id FROM tags WHERE name = ?').get(name.trim());
    if (existing) {
      return res.status(409).json({ success: false, error: 'Tag already exists' });
    }

    const id = uuidv4();
    const now = new Date().toISOString();

    db.prepare('INSERT INTO tags (id, name, color, created_at) VALUES (?, ?, ?, ?)')
      .run(id, name.trim(), color, now);

    const tag = db.prepare('SELECT * FROM tags WHERE id = ?').get(id);
    res.status(201).json({ success: true, data: tag });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * DELETE /api/tags/:id
 * 删除标签
 * 外键级联会自动删除 node_tags 中的关联记录
 */
router.delete('/:id', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const result = db.prepare('DELETE FROM tags WHERE id = ?').run(req.params.id);
    if (result.changes === 0) {
      return res.status(404).json({ success: false, error: 'Tag not found' });
    }
    res.json({ success: true, message: 'Tag deleted' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;

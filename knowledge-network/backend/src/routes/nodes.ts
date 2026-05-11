/**
 * 知识节点路由模块
 * Nodes Router
 *
 * 提供知识节点的完整 CRUD 操作：
 *   GET    /api/nodes              - 获取所有节点列表
 *   GET    /api/nodes/:id          - 获取单个节点详情（含标签和连接）
 *   POST   /api/nodes              - 创建新节点
 *   PUT    /api/nodes/:id          - 更新节点信息
 *   DELETE /api/nodes/:id          - 删除节点（级联删除关联的边和标签）
 *   POST   /api/nodes/:id/tags     - 给节点添加标签
 *   DELETE /api/nodes/:id/tags/:id - 移除节点的标签
 *   GET    /api/nodes/search/all?q= - 全文搜索节点
 */

import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';        // UUID 生成器
import { marked } from 'marked';              // Markdown 转 HTML
import { getDb } from '../database';
import type { KnowledgeNode } from '../types';

const router = Router();

/**
 * GET /api/nodes
 * 获取所有节点列表
 * 返回每个节点的基本信息、连接数量和关联标签名
 */
router.get('/', (_req: Request, res: Response) => {
  try {
    const db = getDb();
    const nodes = db.prepare(`
      SELECT n.*,
        -- 计算每个节点的连接数
        (SELECT COUNT(*) FROM edges WHERE source_id = n.id OR target_id = n.id) as connection_count,
        -- 使用 GROUP_CONCAT 将标签名拼接为逗号分隔的字符串
        (SELECT GROUP_CONCAT(t.name, ',') FROM tags t
         JOIN node_tags nt ON t.id = nt.tag_id
         WHERE nt.node_id = n.id) as tags
      FROM nodes n
      ORDER BY n.updated_at DESC
    `).all() as any[];

    // 将 tags 字符串拆分为数组，方便前端使用
    const result = nodes.map(n => ({
      ...n,
      connection_count: n.connection_count || 0,
      tags: n.tags ? n.tags.split(',') : []
    }));

    res.json({ success: true, data: result });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/nodes/:id
 * 获取单个节点的完整信息
 * 包括 Markdown 渲染后的 HTML、关联标签、关联边
 */
router.get('/:id', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const node = db.prepare('SELECT * FROM nodes WHERE id = ?').get(req.params.id) as KnowledgeNode | undefined;

    if (!node) {
      return res.status(404).json({ success: false, error: 'Node not found' });
    }

    // 将 Markdown 内容渲染为 HTML（使用 marked 库）
    const htmlContent = marked.parse(node.content || '') as string;

    // 查询节点关联的标签
    const tags = db.prepare(`
      SELECT t.* FROM tags t
      JOIN node_tags nt ON t.id = nt.tag_id
      WHERE nt.node_id = ?
    `).all(node.id);

    // 查询节点的所有连接边（包含源/目标节点的标题）
    const edges = db.prepare(`
      SELECT e.*,
        sn.title as source_title,
        tn.title as target_title
      FROM edges e
      JOIN nodes sn ON e.source_id = sn.id
      JOIN nodes tn ON e.target_id = tn.id
      WHERE e.source_id = ? OR e.target_id = ?
    `).all(node.id, node.id);

    res.json({
      success: true,
      data: { ...node, htmlContent, tags, edges }
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/nodes
 * 创建新的知识节点
 * 自动生成随机位置，使新节点分散在图谱中
 */
router.post('/', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const { title, content = '', color = '#4A90D9', x = 0, y = 0 } = req.body;

    // 标题为必填项
    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, error: 'Title is required' });
    }

    const id = uuidv4();                    // 生成唯一 ID
    const now = new Date().toISOString();   // 当前时间戳

    db.prepare(`
      INSERT INTO nodes (id, title, content, color, x, y, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, title.trim(), content, color, x, y, now, now);

    const node = db.prepare('SELECT * FROM nodes WHERE id = ?').get(id);
    res.status(201).json({ success: true, data: node });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * PUT /api/nodes/:id
 * 更新已有节点的信息
 * 使用 COALESCE 实现部分更新：只更新提供的字段，未提供的字段保持原值
 */
router.put('/:id', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const node = db.prepare('SELECT * FROM nodes WHERE id = ?').get(req.params.id);
    if (!node) {
      return res.status(404).json({ success: false, error: 'Node not found' });
    }

    const { title, content, color, x, y } = req.body;
    const now = new Date().toISOString();

    // COALESCE(?, field) 表示：如果提供的值为 null，则使用原字段值
    db.prepare(`
      UPDATE nodes
      SET title = COALESCE(?, title),
          content = COALESCE(?, content),
          color = COALESCE(?, color),
          x = COALESCE(?, x),
          y = COALESCE(?, y),
          updated_at = ?
      WHERE id = ?
    `).run(
      title?.trim() ?? null,
      content ?? null,
      color ?? null,
      x ?? null,
      y ?? null,
      now,
      req.params.id
    );

    const updated = db.prepare('SELECT * FROM nodes WHERE id = ?').get(req.params.id);
    res.json({ success: true, data: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * DELETE /api/nodes/:id
 * 删除节点
 * 外键级联会自动删除关联的边和 node_tags 记录
 */
router.delete('/:id', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const result = db.prepare('DELETE FROM nodes WHERE id = ?').run(req.params.id);
    if (result.changes === 0) {
      return res.status(404).json({ success: false, error: 'Node not found' });
    }
    res.json({ success: true, message: 'Node deleted' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/nodes/:id/tags
 * 给节点添加标签
 * INSERT OR IGNORE 确保不会重复添加
 */
router.post('/:id/tags', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const { tagId } = req.body;

    // 验证节点存在
    const node = db.prepare('SELECT id FROM nodes WHERE id = ?').get(req.params.id);
    if (!node) {
      return res.status(404).json({ success: false, error: 'Node not found' });
    }

    // INSERT OR IGNORE：如果已存在则跳过
    db.prepare('INSERT OR IGNORE INTO node_tags (node_id, tag_id) VALUES (?, ?)')
      .run(req.params.id, tagId);

    // 返回节点更新后的标签列表
    const tags = db.prepare(`
      SELECT t.* FROM tags t JOIN node_tags nt ON t.id = nt.tag_id WHERE nt.node_id = ?
    `).all(req.params.id);

    res.json({ success: true, data: tags });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * DELETE /api/nodes/:id/tags/:tagId
 * 移除节点上的指定标签
 */
router.delete('/:id/tags/:tagId', (req: Request, res: Response) => {
  try {
    const db = getDb();
    db.prepare('DELETE FROM node_tags WHERE node_id = ? AND tag_id = ?')
      .run(req.params.id, req.params.tagId);
    res.json({ success: true, message: 'Tag removed' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/nodes/search/all?q=keyword
 * 全文搜索节点
 * 搜索范围：标题、内容、标签名
 */
router.get('/search/all', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const { q } = req.query;

    if (!q || typeof q !== 'string') {
      return res.status(400).json({ success: false, error: 'Search query required' });
    }

    // 使用 LIKE 进行模糊匹配
    const keyword = `%${q}%`;
    const nodes = db.prepare(`
      SELECT DISTINCT n.*,
        (SELECT COUNT(*) FROM edges WHERE source_id = n.id OR target_id = n.id) as connection_count
      FROM nodes n
      LEFT JOIN node_tags nt ON n.id = nt.node_id
      LEFT JOIN tags t ON nt.tag_id = t.id
      WHERE n.title LIKE ?        -- 匹配标题
         OR n.content LIKE ?      -- 匹配内容
         OR t.name LIKE ?         -- 匹配标签名
      ORDER BY n.updated_at DESC
    `).all(keyword, keyword, keyword) as any[];

    // 为每个搜索结果补充标签信息
    const results = nodes.map(n => {
      const tags = db.prepare(`
        SELECT t.* FROM tags t
        JOIN node_tags nt ON t.id = nt.tag_id
        WHERE nt.node_id = ?
      `).all(n.id);
      return { ...n, tags, connection_count: n.connection_count || 0 };
    });

    res.json({ success: true, data: results });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;

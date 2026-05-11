/**
 * 数据库初始化与连接管理
 * Database Setup & Connection Management
 *
 * 使用 SQLite + better-sqlite3，采用 WAL 模式提升并发读写性能
 * 表结构设计：
 *   - nodes:     知识节点（核心实体）
 *   - edges:     节点间的有向连接（邻接表模型）
 *   - tags:      标签定义
 *   - node_tags: 节点与标签的多对多关联表
 */

import Database from 'better-sqlite3';
import path from 'path';

// 数据库文件路径，支持通过环境变量自定义
const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'knowledge.db');

// 单例数据库实例
let db: Database.Database;

/**
 * 获取数据库实例（单例模式）
 * 首次调用时自动创建数据目录、初始化表结构
 */
export function getDb(): Database.Database {
  if (!db) {
    // 确保数据目录存在
    const fs = require('fs');
    const dir = path.dirname(DB_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    // 创建数据库连接
    db = new Database(DB_PATH);

    // WAL 模式：支持并发读写，提升性能
    db.pragma('journal_mode = WAL');

    // 启用外键约束，确保数据完整性（级联删除等）
    db.pragma('foreign_keys = ON');

    // 初始化表结构（仅在表不存在时创建）
    initTables(db);
  }
  return db;
}

/**
 * 初始化数据库表结构
 * 使用 IF NOT EXISTS 确保幂等性，多次执行不会报错
 */
function initTables(db: Database.Database): void {
  db.exec(`
    -- ============================================
    -- 知识节点表
    -- x, y 存储节点在图谱画布中的位置坐标
    -- content 存储 Markdown 格式的笔记内容
    -- ============================================
    CREATE TABLE IF NOT EXISTS nodes (
      id TEXT PRIMARY KEY,                              -- UUID 主键
      title TEXT NOT NULL,                              -- 节点标题
      content TEXT NOT NULL DEFAULT '',                 -- Markdown 内容
      color TEXT NOT NULL DEFAULT '#4A90D9',           -- 节点颜色
      x REAL NOT NULL DEFAULT 0,                        -- 图谱 X 坐标
      y REAL NOT NULL DEFAULT 0,                        -- 图谱 Y 坐标
      created_at TEXT NOT NULL DEFAULT (datetime('now')), -- 创建时间
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))  -- 更新时间
    );

    -- ============================================
    -- 连接边表（有向图邻接表）
    -- source_id → target_id 表示从源节点指向目标节点
    -- 外键级联删除：删除节点时自动删除相关边
    -- ============================================
    CREATE TABLE IF NOT EXISTS edges (
      id TEXT PRIMARY KEY,                              -- UUID 主键
      source_id TEXT NOT NULL,                          -- 源节点 ID
      target_id TEXT NOT NULL,                          -- 目标节点 ID
      label TEXT NOT NULL DEFAULT '',                   -- 连接标签（描述关系）
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (source_id) REFERENCES nodes(id) ON DELETE CASCADE,
      FOREIGN KEY (target_id) REFERENCES nodes(id) ON DELETE CASCADE
    );

    -- ============================================
    -- 标签表
    -- name 唯一，避免重复标签
    -- ============================================
    CREATE TABLE IF NOT EXISTS tags (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,                        -- 标签名（唯一）
      color TEXT NOT NULL DEFAULT '#E67E22',           -- 标签颜色
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- ============================================
    -- 节点-标签关联表（多对多关系）
    -- 复合主键确保同一节点不会重复关联同一标签
    -- ============================================
    CREATE TABLE IF NOT EXISTS node_tags (
      node_id TEXT NOT NULL,
      tag_id TEXT NOT NULL,
      PRIMARY KEY (node_id, tag_id),
      FOREIGN KEY (node_id) REFERENCES nodes(id) ON DELETE CASCADE,
      FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
    );

    -- ============================================
    -- 索引定义（加速查询）
    -- ============================================
    CREATE INDEX IF NOT EXISTS idx_edges_source ON edges(source_id);
    CREATE INDEX IF NOT EXISTS idx_edges_target ON edges(target_id);
    CREATE INDEX IF NOT EXISTS idx_node_tags_node ON node_tags(node_id);
    CREATE INDEX IF NOT EXISTS idx_node_tags_tag ON node_tags(tag_id);
    CREATE INDEX IF NOT EXISTS idx_nodes_title ON nodes(title);   -- 支持按标题搜索
    CREATE INDEX IF NOT EXISTS idx_tags_name ON tags(name);       -- 支持按标签名搜索
  `);
}

/**
 * 关闭数据库连接
 * 在服务优雅关闭时调用
 */
export function closeDb(): void {
  if (db) {
    db.close();
  }
}

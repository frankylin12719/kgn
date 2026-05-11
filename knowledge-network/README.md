# 🧠 Knowledge Network

A personal knowledge graph tool that helps users build, visualize, and connect ideas and information.

<p align="center">
  <img src="https://img.shields.io/badge/react-18.x-61DAFB?logo=react" alt="React">
  <img src="https://img.shields.io/badge/typescript-5.x-3178C6?logo=typescript" alt="TypeScript">
  <img src="https://img.shields.io/badge/node.js-20.x-339933?logo=node.js" alt="Node.js">
  <img src="https://img.shields.io/badge/sqlite-3.x-003B57?logo=sqlite" alt="SQLite">
  <img src="https://img.shields.io/badge/docker-ready-2496ED?logo=docker" alt="Docker">
</p>

## ✨ Features

- **🧩 Node Creation & Connection** — Create knowledge nodes and link them to form a network
- **🏷 Tag System** — Organize nodes with a flexible tagging system
- **🔍 Full-Text Search** — Search across titles, content, and tags
- **📂 Import / Export** — Export your knowledge graph as JSON, import to restore or merge
- **📊 Force-Directed Graph** — Visualize your knowledge network with interactive graph (vis-network)
- **📝 Markdown Support** — Write rich content in Markdown, preview rendered HTML
- **📱 Responsive Layout** — Sidebar + graph main area layout
- **🐳 Docker Deploy** — One-command deployment with Docker Compose

## 🏗 Architecture

```
┌──────────────────────────────────────────────────┐
│                    Frontend                       │
│  React 18 + TypeScript + Vite + vis-network      │
│  Port: 5173 (dev) / served by backend (prod)     │
└────────────────────┬─────────────────────────────┘
                     │ REST API (JSON)
┌────────────────────▼─────────────────────────────┐
│                    Backend                        │
│  Express.js + TypeScript + better-sqlite3         │
│  Port: 3001                                       │
└────────────────────┬─────────────────────────────┘
                     │
┌────────────────────▼─────────────────────────────┐
│                  SQLite (WAL)                     │
│  Tables: nodes, edges, tags, node_tags            │
└──────────────────────────────────────────────────┘
```

### Database Schema

| Table | Description |
|-------|-------------|
| `nodes` | Knowledge nodes (id, title, content, color, position) |
| `edges` | Connections between nodes (source_id → target_id, label) |
| `tags` | Tag definitions (name, color) |
| `node_tags` | Many-to-many node-tag relationships |

## 🚀 Quick Start

### Prerequisites

- **Node.js** >= 20
- **npm** >= 9

### Development

```bash
# 1. Install backend dependencies & start
cd backend
npm install
npm run dev          # → http://localhost:3001

# 2. Install frontend dependencies & start (new terminal)
cd frontend
npm install
npm run dev          # → http://localhost:5173
```

Open `http://localhost:5173` — the frontend proxies API calls to the backend automatically.

### Production (Docker)

```bash
# 一体化部署（推荐）：后端同时托管 API 和前端
docker compose up -d all-in-one

# 或前后端分离部署
docker compose up -d
```

Visit `http://localhost:3001`.

### Deployment on Tencent Lighthouse（腾讯轻量服务器部署）

```bash
# 1. 在 Lighthouse 控制台创建实例
#    推荐配置：2核2G，Ubuntu 22.04 / CentOS 8

# 2. SSH 登录服务器后，安装 Docker
curl -fsSL https://get.docker.com | bash
# 安装 Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# 3. 克隆项目
git clone <your-repo-url>
cd knowledge-network

# 4. 启动服务
docker compose up -d all-in-one

# 5. 检查服务状态
docker compose ps
docker compose logs -f

# 6. 配置防火墙（Lighthouse 控制台）
#    添加规则：TCP 端口 3001
#    访问 http://<服务器公网IP>:3001

# 7. 数据备份
#    数据库文件持久化在 Docker 卷中
docker run --rm -v knowledge-network_knowledge-data:/data alpine cp /data/knowledge.db /backup/

# 8. 定期备份（crontab 示例）
#    0 3 * * * docker run --rm -v knowledge-network_knowledge-data:/data -v /backup:/backup alpine cp /data/knowledge.db /backup/knowledge-$(date +\%Y\%m\%d).db
```

## 📡 API Endpoints

### Nodes
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/nodes` | List all nodes |
| GET | `/api/nodes/:id` | Get node with details |
| POST | `/api/nodes` | Create node |
| PUT | `/api/nodes/:id` | Update node |
| DELETE | `/api/nodes/:id` | Delete node |
| GET | `/api/nodes/search/all?q=` | Search nodes |
| POST | `/api/nodes/:id/tags` | Add tag to node |
| DELETE | `/api/nodes/:id/tags/:tagId` | Remove tag from node |

### Edges
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/edges` | List all edges |
| POST | `/api/edges` | Create edge |
| DELETE | `/api/edges/:id` | Delete edge |

### Tags
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/tags` | List all tags |
| POST | `/api/tags` | Create tag |
| DELETE | `/api/tags/:id` | Delete tag |

### Import/Export
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/io/export` | Export as JSON |
| POST | `/api/io/import` | Import from JSON |

## 🛠 Tech Highlights

- **Graph Database Patterns** — SQLite with adjacency list + many-to-many relationships
- **ForceAtlas2 Layout** — Physics-based graph layout algorithm via vis-network
- **Markdown Rendering** — `marked` library for server-side Markdown → HTML
- **Full-Text Search** — SQL LIKE with indexed title/content/tag columns
- **WAL Mode** — SQLite Write-Ahead Logging for concurrent read/write

## 📁 Project Structure

```
knowledge-network/
├── docker-compose.yml
├── Dockerfile.combined
├── README.md
├── backend/
│   ├── Dockerfile
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── index.ts          # Express server entry
│       ├── database.ts       # SQLite setup & migrations
│       ├── types.ts          # Shared type definitions
│       └── routes/
│           ├── nodes.ts      # Node CRUD + search
│           ├── edges.ts      # Edge CRUD
│           ├── tags.ts       # Tag CRUD
│           └── io.ts         # Import/Export
└── frontend/
    ├── Dockerfile
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts
    ├── index.html
    └── src/
        ├── main.tsx          # React entry
        ├── App.tsx           # Main app with state
        ├── api/
        │   └── client.ts     # API client
        ├── types/
        │   └── index.ts      # Frontend types
        ├── components/
        │   ├── GraphView.tsx     # vis-network graph
        │   ├── NodeEditor.tsx    # Create/edit nodes
        │   ├── SearchBar.tsx     # Search UI
        │   ├── TagManager.tsx    # Tag management
        │   └── ImportExport.tsx  # Import/Export UI
        └── styles/
            └── index.css     # Global styles
```

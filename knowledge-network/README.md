# 🧠 Knowledge Network

一个帮助用户构建个人知识网络的工具，支持可视化连接各种想法和信息。

<p align="center">
  <img src="https://img.shields.io/badge/react-18.x-61DAFB?logo=react" alt="React">
  <img src="https://img.shields.io/badge/typescript-5.x-3178C6?logo=typescript" alt="TypeScript">
  <img src="https://img.shields.io/badge/node.js-20.x-339933?logo=node.js" alt="Node.js">
  <img src="https://img.shields.io/badge/sqlite-3.x-003B57?logo=sqlite" alt="SQLite">
  <img src="https://img.shields.io/badge/docker-ready-2496ED?logo=docker" alt="Docker">
</p>

## ✨ 功能

- **🧩 节点创建与连接** — 创建知识节点并用边连接，形成知识网络
- **🏷 标签系统** — 灵活的标签分类管理
- **🔍 全文搜索** — 标题、内容、标签的跨字段搜索
- **📂 导入/导出** — JSON 格式导入导出，支持合并模式
- **📊 力导向图** — vis-network 力导向图可视化知识网络
- **📝 Markdown 支持** — Markdown 编写内容，实时预览
- **📱 响应式布局** — 侧边栏 + 图谱主区域
- **🐳 Docker 部署** — Docker Compose 一键部署

---

## 🏗 架构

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

### 数据库表结构

| 表 | 说明 |
|----|------|
| `nodes` | 知识节点（id、标题、内容、颜色、位置） |
| `edges` | 节点连接（source_id → target_id、标签） |
| `tags` | 标签定义（名称、颜色） |
| `node_tags` | 节点-标签多对多关系 |

---

## 🚀 本地开发

> 需要 Node.js >= 20、npm >= 9

```bash
# 1. 启动后端
cd backend
npm install
npm run dev          # → http://localhost:3001

# 2. 新终端，启动前端
cd frontend
npm install
npm run dev          # → http://localhost:5173
```

浏览器打开 `http://localhost:5173`，前端通过 Vite 代理将 `/api` 请求转发到后端。

---

## 🐳 Docker 生产部署

### 前置条件

在部署服务器上需要安装：

- **Docker** >= 20.10
- **Docker Compose** >= 2.0（插件版，`docker compose` 命令）

### 部署模式对比

| 模式 | 命令 | 端口 | 场景 |
|------|------|------|------|
| **all-in-one（推荐）** | `docker compose up -d all-in-one` | `3001` | **生产环境首选**，单容器同时提供 API + 前端 |
| 前后端分离 | `docker compose up -d` | `3001` + `5173` | 仅开发/演示用途，不推荐生产使用 |

> **说明：** 分离模式仅供本地开发测试。后端 `index.ts` 已内置前端静态文件托管，生产环境请使用 **all-in-one 模式**。

### 步骤 1：克隆项目

```bash
git clone https://github.com/frankylin12719/kgn.git
cd knowledge-network
```

### 步骤 2：启动服务

```bash
# 首次启动：构建镜像 + 后台运行
docker compose up -d --build all-in-one

# 后续重启只需
docker compose up -d all-in-one
```

### 步骤 3：验证

```bash
# 检查容器状态
docker compose ps

# 检查 API 健康
curl http://localhost:3001/api/health
# → {"status":"ok","timestamp":"..."}

# 浏览器访问
# http://localhost:3001
```

### 常用运维命令

```bash
# 查看实时日志
docker compose logs -f all-in-one

# 重启服务
docker compose restart all-in-one

# 停止服务
docker compose stop

# 停止并删除容器（数据卷保留）
docker compose down

# 停止并删除容器+数据卷（⚠️ 数据丢失）
docker compose down -v

# 更新代码后重新部署
git pull
docker compose up -d --build all-in-one
```

### 数据持久化

数据库文件存储在 Docker 命名卷 `knowledge-network_knowledge-data` 中，容器删除后数据不丢失。

```bash
# 查看卷位置
docker volume inspect knowledge-network_knowledge-data
```

### 数据备份

```bash
# 使用备份脚本（推荐）
bash scripts/backup.sh
# 备份文件保存到 ./backups/ 目录

# 手动备份
docker run --rm \
  -v knowledge-network_knowledge-data:/data \
  -v $(pwd)/backups:/backup \
  alpine cp /data/knowledge.db /backup/knowledge-$(date +%Y%m%d).db
```

### 数据恢复

```bash
# 列出可用备份
ls -lh backups/

# 恢复指定备份
bash scripts/restore.sh backups/knowledge-20260511_120000.db
# 恢复前会自动备份当前数据，防止误操作
```

### 定时备份（crontab）

```bash
# 编辑 crontab
crontab -e

# 添加以下行：每天凌晨 3 点自动备份
0 3 * * * cd /root/knowledge-network && bash scripts/backup.sh >> backups/backup.log 2>&1
```

---

## ☁️ Lighthouse 部署指南（手把手）

腾讯轻量应用服务器（Lighthouse）支持 Docker CE 容器镜像，本指南带你从零完成部署。

---

### 第一步：创建 Lighthouse 实例

1. 登录 [腾讯云 Lighthouse 控制台](https://console.cloud.tencent.com/lighthouse)
2. 点击「新建实例」
3. 选择以下配置：

| 配置项 | 推荐值 |
|--------|--------|
| 地域 | 靠近用户的可用区 |
| 镜像 | **Docker CE**（Ubuntu 22.04 也可以，手动安装 Docker） |
| 套餐 | **2 核 2GB** 及以上 |
| 实例名称 | `knowledge-network` |

4. 完成购买，等待实例「运行中」

> 💡 **选 Docker CE 镜像**可以跳过手动安装 Docker 的步骤。

---

### 第二步：获取公网 IP

进入 Lighthouse 控制台 → 实例列表 → 复制实例的 **公网 IP**，下面用 `YOUR_IP` 指代。

---

### 第三步：SSH 登录服务器

**方式 A：使用 Lighthouse 控制台（最简单）**

点击实例卡片 →「远程登录」→ 点击「登录」进入网页终端。

**方式 B：使用本地终端**

```bash
# Windows PowerShell / CMD
ssh root@YOUR_IP

# Mac / Linux
ssh root@YOUR_IP
```

首次登录时输入 `yes` 确认指纹，默认密码在 Lighthouse 控制台查看。

---

### 第四步：安装 Docker 环境

> 如果选择了 **Docker CE 镜像**，Docker 已预装，跳到步骤五。

```bash
# 1. 安装 Docker（官方一键脚本）
curl -fsSL https://get.docker.com | bash

# 2. 安装 Docker Compose（插件版）
sudo apt-get update
sudo apt-get install -y docker-compose-plugin

# 3. 启动 Docker 并设为开机自启
sudo systemctl start docker
sudo systemctl enable docker

# 4. 验证安装
docker --version
docker compose version
# 两个命令均有输出版本号即为成功
```

---

### 第五步：一键部署（推荐）

项目已提供自动化部署脚本，执行它即可完成全部操作：

```bash
# 1. 克隆项目
git clone https://github.com/frankylin12719/kgn.git
cd knowledge-network

# 2. 赋予脚本执行权限
chmod +x scripts/setup.sh

# 3. 运行一键部署
bash scripts/setup.sh
```

脚本自动完成：Docker 安装 → 代码拉取 → 镜像构建 → 服务启动 → 健康验证。

---

### 第五步（备选）：手动部署

如果不想使用自动化脚本，按以下手动步骤执行：

```bash
# 1. 克隆项目
git clone https://github.com/frankylin12719/kgn.git
cd knowledge-network

# 2. 创建必要目录
mkdir -p backups ssl

# 3. 构建并启动（首次约 3-5 分钟）
docker compose up -d --build all-in-one

# 4. 验证服务
curl http://localhost:3001/api/health
# 应返回 {"status":"ok","timestamp":"..."}

# 5. 查看日志
docker compose logs -f
```

---

### 第六步：配置防火墙（关键！）

Lighthouse 默认关闭所有入站端口，需要在控制台开放 3001 端口：

1. 进入 Lighthouse 控制台 → 点击实例 → 选择 **防火墙** 标签
2. 点击 **添加规则**
3. 填写如下：

| 字段 | 值 |
|------|-----|
| 应用类型 | 自定义 |
| 协议 | TCP |
| 端口 | **3001** |
| 策略 | 允许 |
| 备注 | Knowledge Network |

4. 点击「确定」保存

---

### 第七步：验证访问

浏览器打开：

```
http://YOUR_IP:3001
```

你应该能看到 Knowledge Network 的 Web 界面。创建几个节点试试，确认功能正常。

> ⚠️ 浏览器地址栏可能显示「不安全」，因为使用的是 HTTP 非加密连接。如需 HTTPS 加密访问，请参考下文 [可选] 配置 HTTPS。

---

### 第八步：数据备份配置

```bash
# 立即备份一次
bash scripts/backup.sh

# 配置每日自动备份
crontab -e
# 添加以下行（每天凌晨 3 点执行）：
0 3 * * * cd ~/knowledge-network && bash scripts/backup.sh >> backups/backup.log 2>&1

# 验证 crontab 已保存
crontab -l
```

备份文件存储在 `~/knowledge-network/backups/` 目录，默认保留 30 天。

**建议：** 定期将备份文件下载到本地，或上传到对象存储（COS）做异地备份。

---

### [可选] 配置 HTTPS（Nginx 反向代理 + SSL）

如果拥有域名并希望 HTTPS 加密访问：

#### 1. 安装 Nginx

```bash
sudo apt-get install -y nginx
sudo systemctl enable nginx
```

#### 2. 上传 SSL 证书到服务器

将证书文件上传到 `~/knowledge-network/ssl/` 目录：

```
ssl/
├── fullchain.pem    # 证书链文件
└── privkey.pem      # 私钥文件
```

> 💡 免费 SSL 证书可以从 [Let's Encrypt](https://letsencrypt.org/) 获取，或使用腾讯云 SSL 证书服务。

#### 3. 创建 Nginx 配置

```bash
sudo nano /etc/nginx/sites-available/knowledge
```

写入以下内容（将 `YOUR_DOMAIN` 替换为你的域名或保持 `_`）：

```nginx
# HTTP → HTTPS 自动跳转
server {
    listen 80;
    server_name _;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name _;

    # SSL 证书路径（根据你上传的位置修改）
    ssl_certificate     /root/knowledge-network/ssl/fullchain.pem;
    ssl_certificate_key /root/knowledge-network/ssl/privkey.pem;

    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES128-GCM-SHA256:ECDHE-RSA-AES256-GCM-SHA384;
    ssl_prefer_server_ciphers on;

    # 客户端上传限制（适配大文件导入）
    client_max_body_size 50m;

    # Gzip 压缩
    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml;
    gzip_min_length 256;

    # 反向代理到 all-in-one 容器
    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 300s;
    }
}
```

#### 4. 启用配置

```bash
# 创建软链接启用站点
sudo ln -s /etc/nginx/sites-available/knowledge /etc/nginx/sites-enabled/

# 删除默认站点
sudo rm -f /etc/nginx/sites-enabled/default

# 测试配置
sudo nginx -t

# 重新加载 Nginx
sudo nginx -s reload
```

#### 5. 更新防火墙

在 Lighthouse 防火墙中额外开放端口 80 和 443。

#### 6. 验证

浏览器访问 `https://YOUR_IP`（或 `https://你的域名`），确认出现 🔒 锁标志。

---

### 更新部署

后续代码更新时，在服务器上执行：

```bash
cd ~/knowledge-network
git pull
docker compose up -d --build all-in-one
docker compose logs -f        # 观察启动日志
```

---

### 故障排查

| 问题 | 排查方法 |
|------|---------|
| 服务无法访问 | `docker compose ps` 检查容器是否运行；检查防火墙规则 |
| 端口被占用 | `sudo lsof -i :3001` 查看占用进程 |
| 容器启动失败 | `docker compose logs all-in-one` 查看错误日志 |
| 构建失败（内存不足） | 停止其他容器释放内存；给服务器加 swap |
| 数据丢失 | 检查 Docker 卷：`docker volume ls \| grep knowledge`；用恢复脚本恢复 |

**添加 swap（编译时内存不够时）：**

```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

---

## 📡 API 接口

### Nodes（节点）

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/nodes` | 获取全部节点 |
| GET | `/api/nodes/:id` | 获取节点详情（含标签、边） |
| POST | `/api/nodes` | 创建节点 |
| PUT | `/api/nodes/:id` | 更新节点 |
| DELETE | `/api/nodes/:id` | 删除节点 |
| GET | `/api/nodes/search/all?q=` | 全文搜索 |
| POST | `/api/nodes/:id/tags` | 添加标签 |
| DELETE | `/api/nodes/:id/tags/:tagId` | 移除标签 |

### Edges（边）

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/edges` | 获取全部边 |
| POST | `/api/edges` | 创建边 |
| DELETE | `/api/edges/:id` | 删除边 |

### Tags（标签）

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/tags` | 获取全部标签 |
| POST | `/api/tags` | 创建标签 |
| DELETE | `/api/tags/:id` | 删除标签 |

### Import/Export（导入导出）

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/io/export` | 导出 JSON |
| POST | `/api/io/import` | 导入 JSON |

---

## 🛠 技术亮点

- **图数据模式** — SQLite 邻接表 + 多对多关系实现
- **ForceAtlas2 布局** — vis-network 物理引擎力导向图算法
- **Markdown 渲染** — `marked` 服务端 Markdown → HTML
- **全文搜索** — SQL LIKE + 索引优化
- **WAL 模式** — SQLite 预写日志，支持并发读写
- **多阶段构建** — Docker 镜像优化，最终镜像仅含运行时依赖

---

## 📁 项目结构

```
knowledge-network/
├── docker-compose.yml          # Docker 编排文件
├── Dockerfile.combined         # all-in-one 一体化 Dockerfile
├── README.md
├── scripts/
│   ├── setup.sh                # Lighthouse 一键部署脚本
│   ├── backup.sh               # 数据备份脚本
│   └── restore.sh              # 数据恢复脚本
├── backend/
│   ├── Dockerfile
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── index.ts            # Express 入口
│       ├── database.ts         # SQLite 初始化与迁移
│       ├── types.ts            # 类型定义
│       └── routes/
│           ├── nodes.ts        # 节点 CRUD + 搜索
│           ├── edges.ts        # 边 CRUD
│           ├── tags.ts         # 标签 CRUD
│           └── io.ts           # 导入/导出
└── frontend/
    ├── Dockerfile
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts
    ├── index.html
    └── src/
        ├── main.tsx            # React 入口
        ├── App.tsx             # 主应用组件
        ├── api/
        │   └── client.ts       # API 客户端
        ├── types/
        │   └── index.ts
        ├── components/
        │   ├── GraphView.tsx   # vis-network 图谱
        │   ├── NodeEditor.tsx  # 节点编辑器
        │   ├── SearchBar.tsx   # 搜索栏
        │   ├── TagManager.tsx  # 标签管理
        │   └── ImportExport.tsx # 导入/导出
        └── styles/
            └── index.css
```

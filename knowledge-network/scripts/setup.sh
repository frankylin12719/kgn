#!/bin/bash
# ============================================
# Knowledge Network - Lighthouse 一键部署脚本
#
# 用法：在 Lighthouse Ubuntu 实例上运行
#   chmod +x scripts/setup.sh
#   ./scripts/setup.sh
#
# 该脚本自动完成：
#   1. 安装 Docker + Docker Compose
#   2. 克隆项目 / 拉取最新代码
#   3. 构建并启动 all-in-one 服务
#   4. 配置开机自启
# ============================================

set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

log_info()  { echo -e "${CYAN}[INFO]${NC}  $1"; }
log_ok()    { echo -e "${GREEN}[OK]${NC}    $1"; }
log_warn()  { echo -e "${YELLOW}[WARN]${NC}  $1"; }
log_error() { echo -e "${RED}[ERROR]${NC} $1"; }

echo "============================================"
echo "  Knowledge Network - Lighthouse 部署"
echo "  $(date '+%Y-%m-%d %H:%M:%S')"
echo "============================================"
echo ""

# =============================================
# 步骤 1：检测系统环境
# =============================================
log_info "检测系统环境..."

if [ -f /etc/os-release ]; then
    . /etc/os-release
    log_ok "操作系统: $NAME $VERSION"
else
    log_error "无法识别操作系统，仅支持 Ubuntu/Debian"
    exit 1
fi

# 检查 CPU / 内存
CPU_CORES=$(nproc)
MEM_TOTAL=$(free -m | awk '/^Mem:/{print $2}')
log_ok "CPU 核心: ${CPU_CORES}, 内存: ${MEM_TOTAL}MB"

if [ "$MEM_TOTAL" -lt 1024 ]; then
    log_warn "内存不足 1GB，建议至少 2GB 以确保编译顺利"
fi

# =============================================
# 步骤 2：安装 Docker
# =============================================
log_info "检查 Docker..."

if command -v docker &> /dev/null; then
    log_ok "Docker 已安装: $(docker --version)"
else
    log_info "正在安装 Docker（约 1-2 分钟）..."
    curl -fsSL https://get.docker.com | bash
    
    if command -v docker &> /dev/null; then
        log_ok "Docker 安装完成"
    else
        log_error "Docker 安装失败，请检查网络连接"
        exit 1
    fi
fi

# =============================================
# 步骤 3：安装 Docker Compose（插件版）
# =============================================
log_info "检查 Docker Compose..."

if docker compose version &> /dev/null; then
    log_ok "Docker Compose 已安装: $(docker compose version --short 2>/dev/null || docker compose version)"
else
    log_info "正在安装 Docker Compose..."
    sudo apt-get update -qq
    sudo apt-get install -y -qq docker-compose-plugin
    log_ok "Docker Compose 安装完成"
fi

# =============================================
# 步骤 4：启动 Docker 并设为开机自启
# =============================================
log_info "配置 Docker 服务..."

sudo systemctl start docker
sudo systemctl enable docker

if systemctl is-active --quiet docker; then
    log_ok "Docker 服务已运行，开机自启已启用"
else
    log_error "Docker 服务启动失败"
    exit 1
fi

# =============================================
# 步骤 5：添加当前用户到 docker 组
# =============================================
if groups "$USER" | grep -q docker; then
    log_ok "用户 $USER 已在 docker 组中"
else
    sudo usermod -aG docker "$USER"
    log_warn "已将 $USER 加入 docker 组，可能需要重新登录生效"
fi

# =============================================
# 步骤 6：获取 / 更新项目代码
# =============================================
PROJECT_DIR="$HOME/knowledge-network"

if [ -d "$PROJECT_DIR/.git" ]; then
    log_info "项目已存在，拉取最新代码..."
    cd "$PROJECT_DIR"
    git pull origin main
    log_ok "代码已更新"
else
    log_info "克隆项目..."
    cd "$HOME"
    git clone https://github.com/frankylin12719/kgn.git knowledge-network
    cd "$PROJECT_DIR"
    log_ok "项目克隆完成"
fi

# =============================================
# 步骤 7：创建必要目录
# =============================================
mkdir -p "$PROJECT_DIR/backups" "$PROJECT_DIR/ssl"
log_ok "目录结构已就绪"

# =============================================
# 步骤 8：构建并启动服务
# =============================================
log_info "构建并启动 all-in-one 服务（首次约 3-5 分钟）..."

cd "$PROJECT_DIR"
docker compose build all-in-one
docker compose up -d all-in-one

# 等待服务启动
sleep 5

# =============================================
# 步骤 9：验证服务
# =============================================
log_info "验证服务..."

if docker compose ps | grep -q "Up"; then
    log_ok "容器已启动"
else
    log_error "容器未正常运行，查看日志: docker compose logs"
    docker compose logs --tail=20
    exit 1
fi

# 健康检查
RETRY=0
MAX_RETRY=12
while [ $RETRY -lt $MAX_RETRY ]; do
    if curl -sf http://localhost:3001/api/health > /dev/null 2>&1; then
        log_ok "API 健康检查通过 ✓"
        break
    fi
    RETRY=$((RETRY + 1))
    sleep 5
done

if [ $RETRY -ge $MAX_RETRY ]; then
    log_error "服务启动超时，请检查: docker compose logs"
fi

# =============================================
# 完成
# =============================================
SERVER_IP=$(curl -s ifconfig.me 2>/dev/null || curl -s ip.sb 2>/dev/null || echo "YOUR_SERVER_IP")

echo ""
echo "============================================"
echo "  🎉 部署完成！"
echo "============================================"
echo ""
echo "  访问地址: http://${SERVER_IP}:3001"
echo ""
echo "  常用命令："
echo "    查看状态:  docker compose ps"
echo "    查看日志:  docker compose logs -f"
echo "    重启服务:  docker compose restart"
echo "    停止服务:  docker compose down"
echo "    数据备份:  bash scripts/backup.sh"
echo ""
echo "  ⚠️  下一步：在 Lighthouse 防火墙中开放 TCP 3001 端口"
echo "============================================"

#!/bin/bash
# ============================================
# Knowledge Network - 数据备份脚本
#
# 用法：
#   chmod +x scripts/backup.sh
#   bash scripts/backup.sh
#
# 功能：
#   1. 从 Docker 卷备份 SQLite 数据库
#   2. 通过 API 导出完整 JSON（可选，作为双重保险）
#   3. 自动清理 30 天前的旧备份
# ============================================

set -euo pipefail

# ---- 配置 ----
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
BACKUP_DIR="$PROJECT_DIR/backups"
VOLUME_NAME="knowledge-network_knowledge-data"    # Docker 卷名称
RETENTION_DAYS=30                                  # 备份保留天数
DATE=$(date +%Y%m%d_%H%M%S)

mkdir -p "$BACKUP_DIR"

echo "============================================"
echo "  Knowledge Network 数据备份"
echo "  时间：$(date '+%Y-%m-%d %H:%M:%S')"
echo "============================================"

# ---- 方式 1：从 Docker 卷直接复制数据库 ----
echo ""
echo "[1/2] 备份 SQLite 数据库文件..."

docker run --rm \
    -v "${VOLUME_NAME}:/data" \
    -v "$BACKUP_DIR:/backup" \
    alpine sh -c "cp /data/knowledge.db /backup/knowledge-${DATE}.db 2>/dev/null && echo 'OK'" || {
    echo "  ⚠  卷 ${VOLUME_NAME} 不存在，尝试从运行中容器备份..."
    # 备选：从运行的 all-in-one 容器复制
    if docker ps --format '{{.Names}}' | grep -q "knowledge-network"; then
        docker cp knowledge-network:/app/data/knowledge.db "$BACKUP_DIR/knowledge-${DATE}.db"
        echo "  ✓ 从容器中备份完成"
    else
        echo "  ✗ 容器未运行且卷不存在，无法备份"
        exit 1
    fi
}

echo "  ✓ 数据库已备份: backups/knowledge-${DATE}.db"

# ---- 方式 2：通过 API 导出完整 JSON（双重保险） ----
echo ""
echo "[2/2] 导出 JSON 完整数据..."

if curl -sf http://localhost:3001/api/io/export -o "$BACKUP_DIR/knowledge-${DATE}.json" 2>/dev/null; then
    echo "  ✓ JSON 已导出: backups/knowledge-${DATE}.json"
else
    echo "  ⚠ JSON 导出失败（服务可能未运行，仅保留数据库备份）"
fi

# ---- 清理过期备份 ----
echo ""
DELETED=$(find "$BACKUP_DIR" -name "knowledge-*.db" -mtime "+${RETENTION_DAYS}" -delete -print 2>/dev/null | wc -l)
echo "已清理 ${DELETED} 个 ${RETENTION_DAYS} 天前的旧备份"

# ---- 汇总 ----
echo ""
echo "============================================"
echo "  备份完成！"
echo "  文件: backups/knowledge-${DATE}.db"
echo "  大小: $(du -h "$BACKUP_DIR/knowledge-${DATE}.db" 2>/dev/null | cut -f1 || echo 'N/A')"
echo "============================================"

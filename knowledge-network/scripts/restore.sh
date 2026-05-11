#!/bin/bash
# ============================================
# Knowledge Network - 数据恢复脚本
#
# 用法：
#   bash scripts/restore.sh backups/knowledge-20260511_120000.db
#
# 功能：
#   1. 恢复前自动备份当前数据（安全措施）
#   2. 将指定备份恢复到 Docker 卷
#   3. 重启服务使数据生效
# ============================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
VOLUME_NAME="knowledge-network_knowledge-data"
CONTAINER_NAME="knowledge-network"

# ---- 参数检查 ----
if [ $# -eq 0 ]; then
    echo "用法: bash scripts/restore.sh <备份文件.db>"
    echo ""
    echo "可用备份："
    ls -1 "$(dirname "$SCRIPT_DIR")/backups"/knowledge-*.db 2>/dev/null | head -10 || echo "  (无备份文件)"
    exit 1
fi

BACKUP_FILE="$1"

if [ ! -f "$BACKUP_FILE" ]; then
    if [ -f "$(dirname "$SCRIPT_DIR")/backups/$BACKUP_FILE" ]; then
        BACKUP_FILE="$(dirname "$SCRIPT_DIR")/backups/$BACKUP_FILE"
    else
        echo "✗ 错误：备份文件不存在: $BACKUP_FILE"
        exit 1
    fi
fi

echo "============================================"
echo "  Knowledge Network 数据恢复"
echo "============================================"
echo ""
echo "  备份文件: $BACKUP_FILE"
echo "  大小:     $(du -h "$BACKUP_FILE" 2>/dev/null | cut -f1)"
echo ""
read -p "  ⚠️  此操作将覆盖当前数据！输入 yes 确认: " CONFIRM

if [ "$CONFIRM" != "yes" ]; then
    echo "  已取消。"
    exit 0
fi

# ---- 步骤 1：备份当前数据（安全措施） ----
echo ""
echo "[1/3] 备份当前数据..."

NOW=$(date +%Y%m%d_%H%M%S)
SAFE_BACKUP="$(dirname "$SCRIPT_DIR")/backups/before-restore-${NOW}.db"

docker run --rm \
    -v "${VOLUME_NAME}:/data" \
    -v "$(dirname "$SCRIPT_DIR")/backups:/backup" \
    alpine sh -c "cp /data/knowledge.db /backup/before-restore-${NOW}.db 2>/dev/null && echo 'OK'" || {
    echo "  ⚠ 当前数据备份失败（可能无现有数据），继续恢复..."
}

if [ -f "$SAFE_BACKUP" ]; then
    echo "  ✓ 当前数据已备份到: backups/before-restore-${NOW}.db"
fi

# ---- 步骤 2：恢复数据到卷 ----
echo ""
echo "[2/3] 恢复备份数据到 Docker 卷..."

docker run --rm \
    -v "${VOLUME_NAME}:/data" \
    -v "$(dirname "$BACKUP_FILE"):/source" \
    alpine sh -c "cp /source/$(basename "$BACKUP_FILE") /data/knowledge.db"

echo "  ✓ 数据已写入 Docker 卷"

# ---- 步骤 3：重启服务 ----
echo ""
echo "[3/3] 重启服务..."

docker compose -f "$(dirname "$SCRIPT_DIR")/docker-compose.yml" restart all-in-one 2>/dev/null || {
    docker compose -f "$(dirname "$SCRIPT_DIR")/docker-compose.yml" up -d all-in-one 2>/dev/null
}

sleep 3

# 检查服务
if curl -sf http://localhost:3001/api/health > /dev/null 2>&1; then
    echo "  ✓ 服务已重启，恢复成功！"
else
    echo "  ⚠ 服务未响应，请手动检查: docker compose logs"
fi

echo ""
echo "============================================"
echo "  恢复完成！"
echo "  如需撤销，请使用: bash scripts/restore.sh backups/before-restore-${NOW}.db"
echo "============================================"

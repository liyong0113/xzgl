#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SERVER="${DEPLOY_SERVER:-ubuntu@1.14.95.169}"
TARGET="${DEPLOY_TARGET:-/var/www/runmin-salary/}"
MODE="${1:---dry-run}"

if [[ "$MODE" == "--dry-run" ]]; then
  RSYNC_DRY_RUN="--dry-run"
  echo "预演上传，不会真正修改服务器文件。确认无误后执行："
  echo "  scripts/deploy-to-server.sh --apply"
elif [[ "$MODE" == "--apply" ]]; then
  RSYNC_DRY_RUN=""
  echo "开始上传到 ${SERVER}:${TARGET}"
else
  echo "用法：scripts/deploy-to-server.sh [--dry-run|--apply]"
  exit 1
fi

rsync -av ${RSYNC_DRY_RUN} \
  --exclude-from="${ROOT}/.rsyncignore" \
  "${ROOT}/" \
  "${SERVER}:${TARGET}"

echo "完成。"

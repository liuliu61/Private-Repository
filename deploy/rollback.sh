#!/usr/bin/env bash
# ============================================================
# 回滚到指定版本
#
# 用法：
#   bash deploy/rollback.sh <commit>       例如 bash deploy/rollback.sh edafeb8
#
# 说明：
#   - 只回滚代码，不回滚数据库。新增的 theme_pref 列对旧代码无影响，可以保留。
#   - 会丢弃服务器上未提交的改动，执行前会二次确认。
# ============================================================
set -euo pipefail

APP_DIR="${APP_DIR:-/www/wwwroot/agent-finance}"
TARGET="${1:-}"

die() { printf '\n\033[31m  ✗ %s\033[0m\n\n' "$*" >&2; exit 1; }

[ -n "$TARGET" ] || die "请指定要回滚到的版本，例如：bash deploy/rollback.sh edafeb8"
cd "$APP_DIR" 2>/dev/null || die "找不到项目目录：$APP_DIR"
git rev-parse --verify "$TARGET^{commit}" >/dev/null 2>&1 || die "版本不存在：$TARGET"

CURRENT="$(git rev-parse --short HEAD)"
printf '\n即将回滚：%s  →  %s\n' "$CURRENT" "$(git rev-parse --short "$TARGET")"
printf '注意：服务器上未提交的代码改动会被丢弃。\n'
printf '继续请输入 yes：'
read -r ANSWER
[ "$ANSWER" = "yes" ] || die "已取消"

git reset --hard "$TARGET"

printf '\n重新安装依赖并构建 …\n'
(cd backend && (npm ci --no-audit --no-fund || npm install --no-audit --no-fund) && npx prisma generate && npm run build)
(
  cd frontend
  npm ci --no-audit --no-fund || npm install --no-audit --no-fund
  set -a; . ./.env; set +a
  NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=2048}" npm run build
)

pm2 reload ecosystem.config.js --update-env

printf '\n等待服务就绪'
for i in $(seq 1 40); do
  sleep 2
  if curl -fsS --max-time 3 http://127.0.0.1:3001/api/health >/dev/null 2>&1; then
    printf '\n\033[32m  ✓ 已回滚到 %s，服务正常\033[0m\n\n' "$(git rev-parse --short HEAD)"
    exit 0
  fi
  printf '.'
done
die "回滚后服务未就绪，请执行 pm2 logs agent-backend --lines 60 查看"

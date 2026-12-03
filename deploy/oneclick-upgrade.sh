#!/usr/bin/env bash
# ============================================================
# 代理商财务系统 · MySQL 一键上线脚本（宝塔 / Linux）
# 作用：拉代码 → 备份数据库 → 数据库结构升级 → 构建 → 重启 → 健康检查
# 用法：
#   bash deploy/oneclick-upgrade.sh              # 正常升级
#   bash deploy/oneclick-upgrade.sh --skip-pull  # 服务器上已手动放好代码
# ============================================================
set -euo pipefail

APP_DIR="${APP_DIR:-/www/wwwroot/agent-finance}"
BACKUP_DIR="${BACKUP_DIR:-/www/backup/agent-finance}"
BRANCH="${BRANCH:-main}"
SKIP_PULL=0
[ "${1:-}" = "--skip-pull" ] && SKIP_PULL=1

log(){ echo -e "\n\033[1;32m[$(date +%H:%M:%S)] $*\033[0m"; }
die(){ echo -e "\n\033[1;31m[失败] $*\033[0m" >&2; exit 1; }

cd "$APP_DIR" || die "目录不存在：$APP_DIR"

# ---------- 0. 环境检查 ----------
log "检查环境"
command -v node >/dev/null || die "未安装 Node.js（建议 20.x）"
command -v npm  >/dev/null || die "未安装 npm"
command -v pm2  >/dev/null || die "未安装 pm2（npm i -g pm2）"
NODE_MAJOR=$(node -p "process.versions.node.split('.')[0]")
[ "$NODE_MAJOR" -ge 18 ] || die "Node.js 版本过低：$(node -v)，需要 18+"

[ -f backend/.env ] || die "缺少 backend/.env，请先按手册第 3 步创建"

# ---------- 1. 拉取代码 ----------
if [ "$SKIP_PULL" = "0" ]; then
  log "拉取最新代码（$BRANCH）"
  git fetch --all
  git checkout "$BRANCH"
  git pull --ff-only
else
  log "跳过 git 拉取"
fi

# ---------- 2. 解析数据库连接 ----------
log "读取数据库配置"
DB_URL=$(grep -E '^DATABASE_URL=' backend/.env | head -1 | cut -d= -f2- | tr -d '"' | tr -d "'")
[ -n "$DB_URL" ] || die "backend/.env 中没有 DATABASE_URL"

eval "$(python3 - "$DB_URL" <<'PY'
import sys, urllib.parse as u
p = u.urlparse(sys.argv[1])
print(f'DB_USER="{u.unquote(p.username or "")}"')
print(f'DB_PASS="{u.unquote(p.password or "")}"')
print(f'DB_HOST="{p.hostname or "127.0.0.1"}"')
print(f'DB_PORT="{p.port or 3306}"')
print(f'DB_NAME="{p.path.lstrip("/")}"')
PY
)"
log "数据库：$DB_USER@$DB_HOST:$DB_PORT/$DB_NAME"

# ---------- 3. 备份数据库 ----------
mkdir -p "$BACKUP_DIR"
STAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="$BACKUP_DIR/before_upgrade_$STAMP.sql"
if command -v mysqldump >/dev/null; then
  log "备份数据库 → $BACKUP_FILE"
  mysqldump -h"$DB_HOST" -P"$DB_PORT" -u"$DB_USER" -p"$DB_PASS" \
    --single-transaction --quick --default-character-set=utf8mb4 "$DB_NAME" > "$BACKUP_FILE" \
    || die "备份失败，已停止上线"
  [ -s "$BACKUP_FILE" ] || die "备份文件为空，已停止上线"
else
  log "未找到 mysqldump，跳过自动备份（请先在宝塔面板手动备份数据库）"
  sleep 3
fi

# ---------- 4. 数据库结构升级 ----------
log "检查数据库结构"
TABLE_EXISTS=$(mysql -h"$DB_HOST" -P"$DB_PORT" -u"$DB_USER" -p"$DB_PASS" -N -B -e \
  "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='$DB_NAME' AND table_name='users';" 2>/dev/null || echo "0")

if [ "$TABLE_EXISTS" = "0" ]; then
  log "检测为空库，执行全量建表（prisma migrate deploy）"
  cd backend
  npm ci
  npx prisma generate
  npx prisma migrate deploy
  cd ..
else
  log "检测为存量库，执行增量结构升级（幂等 SQL）"
  if [ -f sql/20261203_add_user_theme_pref.sql ]; then
    mysql -h"$DB_HOST" -P"$DB_PORT" -u"$DB_USER" -p"$DB_PASS" "$DB_NAME" \
      < sql/20261203_add_user_theme_pref.sql
    log "theme_pref 列检查完成"
  else
    log "未找到增量 SQL，跳过（如已有该列可忽略）"
  fi
  cd backend && npm ci && npx prisma generate && cd ..
fi

# ---------- 5. 构建 ----------
log "构建后端"
cd backend
npm run build
[ -f dist/src/main.js ] || die "后端构建产物缺失：backend/dist/src/main.js"
cd ..

log "构建前端"
cd frontend
npm ci
npm run build
[ -d .next ] || die "前端构建产物缺失：frontend/.next"
cd ..

# ---------- 6. 启动 / 重启 ----------
log "重启服务（PM2）"
export PM2_LOG_DIR="${PM2_LOG_DIR:-/www/wwwlogs/pm2}"
mkdir -p "$PM2_LOG_DIR"
if pm2 describe agent-backend >/dev/null 2>&1; then
  pm2 restart agent-backend --update-env
else
  pm2 start ecosystem.config.js --only agent-backend
fi
if pm2 describe agent-frontend >/dev/null 2>&1; then
  pm2 restart agent-frontend --update-env
else
  pm2 start ecosystem.config.js --only agent-frontend
fi
pm2 save

# ---------- 7. 健康检查 ----------
log "健康检查（最多等 60 秒）"
OK=0
for i in $(seq 1 30); do
  CODE=$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3001/api/health || true)
  if [ "$CODE" = "200" ]; then OK=1; break; fi
  sleep 2
done
[ "$OK" = "1" ] || die "后端健康检查失败，请查看：pm2 logs agent-backend --lines 100"

FE_PORT=$(node -p "process.env.FRONTEND_PORT||3004")
FE_CODE=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$FE_PORT/" || true)
log "后端 health=200，前端 $FE_PORT=$FE_CODE"

echo
echo "============================================================"
echo " 上线完成"
echo " 数据库备份：$BACKUP_FILE"
echo " 访问地址：https://你的域名（Nginx 反代到前端 $FE_PORT）"
echo " 如页面异常：pm2 logs agent-frontend --lines 100"
echo "============================================================"

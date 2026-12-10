#!/usr/bin/env bash
# ============================================================
# 代理商财务系统 · 一键上线脚本
#
# 在服务器上执行：
#   cd /www/wwwroot/agent-finance
#   bash deploy/online-update.sh
#
# 它会依次完成：拉代码 → 备份数据库 → 装依赖 → 生成 Prisma Client
#              → 加 theme_pref 列 → 构建前后端 → 重启 → 健康检查
#
# 可选环境变量：
#   APP_DIR=/www/wwwroot/agent-finance   项目目录
#   BRANCH=main
#   SKIP_BACKUP=1                        跳过自动备份（先在宝塔手动备份过再用）
#   SKIP_PULL=1                          跳过 git pull（用离线 bundle 更新代码时）
# ============================================================
set -euo pipefail

APP_DIR="${APP_DIR:-/www/wwwroot/agent-finance}"
BRANCH="${BRANCH:-main}"
BACKUP_DIR="${BACKUP_DIR:-/www/backup/agent-finance}"
SKIP_BACKUP="${SKIP_BACKUP:-0}"
SKIP_PULL="${SKIP_PULL:-0}"
NPM_REGISTRY="${NPM_REGISTRY:-https://registry.npmjs.org}"

c_info=$'\033[36m'; c_ok=$'\033[32m'; c_err=$'\033[31m'; c_off=$'\033[0m'
step() { printf '\n%s==> %s%s\n' "$c_info" "$*" "$c_off"; }
ok()   { printf '%s  ✓ %s%s\n' "$c_ok" "$*" "$c_off"; }
warn() { printf '%s  ! %s%s\n' $'\033[33m' "$*" "$c_off"; }
die()  { printf '\n%s  ✗ %s%s\n\n' "$c_err" "$*" "$c_off" >&2; exit 1; }

cd "$APP_DIR" 2>/dev/null || die "找不到项目目录：$APP_DIR"

[ -f backend/.env ]  || die "缺少 backend/.env，请先按 DEPLOY.md 配置"
{ [ -f frontend/.env ] || [ -f frontend/.env.production ]; } || die "缺少 frontend/.env(.production)，请先按 DEPLOY.md 配置"
command -v node >/dev/null || die "找不到 node，请确认已安装 Node.js"
command -v npm  >/dev/null || die "找不到 npm，请确认已安装 Node.js"
command -v pm2  >/dev/null || die "找不到 pm2，请在宝塔 PM2 管理器里安装"

step "0/7 记录当前版本（回滚用）"
PREV_COMMIT="$(git rev-parse --short HEAD)"
ok "当前版本：$PREV_COMMIT"

BE_PORT="$(grep -E '^BACKEND_PORT=' backend/.env 2>/dev/null | head -1 | cut -d= -f2- | tr -d ' "' || true)"
BE_PORT="${BE_PORT:-3001}"
FE_PORT="${FRONTEND_PORT:-3004}"

step "1/7 拉取最新代码"
if [ "$SKIP_PULL" = "1" ]; then
  warn "已按 SKIP_PULL=1 跳过（代码已用离线 bundle 或手工方式更新）"
  ok "当前版本：$(git rev-parse --short HEAD)"
else
# GitHub 链路在部分机房会间歇性断流（Failure when receiving data from the peer）。
# 这里固定 HTTP/1.1 + 低速超时，并做 3 次退避重试，避免一次网络抖动打断整次上线。
pull_code() {
  git -c http.version=HTTP/1.1 -c http.lowSpeedLimit=1000 -c http.lowSpeedTime=60 \
      pull --ff-only origin "$BRANCH"
}
PULL_OK=0
for i in 1 2 3; do
  if pull_code; then PULL_OK=1; break; fi
  if [ "$i" -lt 3 ]; then
    warn "第 $i 次拉取失败，$((i * 5)) 秒后重试（共 3 次）"
    sleep $((i * 5))
  fi
done
if [ "$PULL_OK" != "1" ]; then
  die "git pull 连续 3 次失败：先确认服务器能访问 GitHub（curl -I https://github.com），再检查是否有未提交改动（git status）。确认可丢弃本地改动后执行：git fetch origin && git reset --hard origin/$BRANCH"
fi
ok "代码已更新到 $(git rev-parse --short HEAD)"
fi

step "2/7 备份数据库"
if [ "$SKIP_BACKUP" = "1" ]; then
  warn "已按 SKIP_BACKUP=1 跳过（请确认已在宝塔面板手动备份）"
elif ! command -v mysqldump >/dev/null; then
  warn "服务器上没有 mysqldump，跳过自动备份"
  warn "请务必先在 宝塔 → 数据库 → 备份 手动备份一次，再继续"
else
  mapfile -d '' DB_PARTS < <(cd backend && node -e '
    const fs=require("fs");
    const line=fs.readFileSync(".env","utf8").split(/\r?\n/).find(l=>l.trim().startsWith("DATABASE_URL"));
    let url=line.slice(line.indexOf("=")+1).trim().replace(/^["\x27]|["\x27]$/g,"");
    const u=new URL(url);
    process.stdout.write([u.hostname,u.port||"3306",decodeURIComponent(u.username),decodeURIComponent(u.password),u.pathname.replace(/^\//,"")].join("\0"));
  ')
  DB_HOST="${DB_PARTS[0]}"; DB_PORT="${DB_PARTS[1]}"; DB_USER="${DB_PARTS[2]}"; DB_PASS="${DB_PARTS[3]}"; DB_NAME="${DB_PARTS[4]}"
  [ -n "${DB_NAME:-}" ] || die "无法从 backend/.env 解析 DATABASE_URL"
  mkdir -p "$BACKUP_DIR" || die "无法创建备份目录 $BACKUP_DIR，可用 BACKUP_DIR=/可写路径 重试"
  BACKUP_FILE="$BACKUP_DIR/before-$(date +%Y%m%d-%H%M%S).sql"
  MYSQL_PWD="$DB_PASS" mysqldump -h"$DB_HOST" -P"$DB_PORT" -u"$DB_USER" \
    --single-transaction --no-tablespaces --skip-lock-tables "$DB_NAME" > "$BACKUP_FILE" \
    || die "数据库备份失败，已中止（未做任何改动）"
  ok "已备份到 $BACKUP_FILE（$(du -h "$BACKUP_FILE" | cut -f1)）"
fi

step "3/7 安装依赖"
# npm ci 严格按 lock 安装；若镜像挂掉或 lock 里的下载地址失效，自动退回重解析安装
install_deps() {
  local dir="$1" label="$2"
  (
    cd "$dir" || exit 1
    if npm ci --no-audit --no-fund 2>/tmp/af-npm-ci.err; then
      return 0
    fi
    warn "$label 的 npm ci 失败，改用备用源重新解析依赖"
    sed -n '1,3p' /tmp/af-npm-ci.err | sed 's/^/      /'
    npm install --no-package-lock --no-audit --no-fund --registry="$NPM_REGISTRY"
  )
}
install_deps backend "后端" || die "后端依赖安装失败"
ok "后端依赖完成"
install_deps frontend "前端" || die "前端依赖安装失败"
ok "前端依赖完成"

step "4/7 生成 Prisma Client（必须，否则新字段不生效）"
(cd backend && npx prisma generate) || die "prisma generate 失败"
ok "Prisma Client 已生成"

step "5/7 数据库结构补齐（users.theme_pref、customers.owner_id、departments.manager_id、收款卡、发票任务收款单关联）"
(cd backend && node scripts/db-add-theme-pref.mjs) || die "users.theme_pref 变更失败，已中止（服务仍运行旧版本）"
(cd backend && node scripts/db-add-customer-owner.mjs) || die "customers.owner_id 变更失败，已中止（服务仍运行旧版本）"
(cd backend && node scripts/db-add-department-manager.mjs) || die "departments.manager_id 变更失败，已中止（服务仍运行旧版本）"
(cd backend && node scripts/db-add-recharge-cards.mjs) || die "recharge_account_configs 多卡结构变更失败，已中止（服务仍运行旧版本）"
(cd backend && node scripts/db-recharge-cards-v2.mjs) || die "收款卡组织隔离/充值单快照结构变更失败，已中止（服务仍运行旧版本）"
(cd backend && node scripts/db-invoice-task-receive.mjs) || die "发票任务收款单关联结构变更失败，已中止（服务仍运行旧版本）"
ok "数据库结构已就绪"

step "6/7 构建前后端"
(cd backend && npm run build) || die "后端构建失败"
ok "后端构建完成"
(
  cd frontend
  set -a; if [ -f ./.env.production ]; then . ./.env.production; else . ./.env; fi; set +a
  # 全量重建：Next 的 .next 里既有页面 HTML 也有带 hash 的静态资源，
  # 增量构建可能留下「旧 HTML 引用已删除 CSS」的组合，导致新样式不生效。
  rm -rf .next.stale
  [ -d .next ] && mv .next .next.stale
  if ! NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=2048}" npm run build; then
    rm -rf .next
    [ -d .next.stale ] && mv .next.stale .next
    echo "前端构建失败，已恢复上一版 .next" >&2
    exit 1
  fi
) || die "前端构建失败"
ok "前端构建完成"
rm -rf frontend/.next.stale

step "7/7 重启服务并检查"
# 宝塔环境日志目录默认 /www/wwwlogs/pm2；不可写时自动退到项目内，避免启动失败
PM2_LOG_DIR="${PM2_LOG_DIR:-/www/wwwlogs/pm2}"
mkdir -p "$PM2_LOG_DIR" 2>/dev/null || PM2_LOG_DIR="$APP_DIR/logs/pm2"
mkdir -p "$PM2_LOG_DIR"
export PM2_LOG_DIR

if pm2 describe agent-backend >/dev/null 2>&1; then
  pm2 reload ecosystem.config.js --update-env
else
  BACKEND_PORT="$BE_PORT" FRONTEND_PORT="$FE_PORT" pm2 start ecosystem.config.js
fi
ok "pm2 已重启"

printf '  等待服务就绪'
READY=0
for i in $(seq 1 40); do
  sleep 2
  if curl -fsS --max-time 3 "http://127.0.0.1:${BE_PORT}/api/health" >/dev/null 2>&1 \
     && curl -fsS --max-time 3 -o /dev/null "http://127.0.0.1:${FE_PORT}/"; then
    READY=1; break
  fi
  printf '.'
done
printf '\n'
[ "$READY" = "1" ] || die "服务未在 80 秒内就绪，请执行 pm2 logs agent-backend --lines 60 查看原因"

ok "后端 http://127.0.0.1:${BE_PORT}/api/health 正常"
ok "前端 http://127.0.0.1:${FE_PORT}/ 正常"

printf '\n%s🎉 上线完成%s\n' "$c_ok" "$c_off"
printf '   版本：%s\n' "$(git rev-parse --short HEAD)"
printf '   回滚：bash deploy/rollback.sh %s\n\n' "$PREV_COMMIT"

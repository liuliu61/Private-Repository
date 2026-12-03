#!/usr/bin/env bash
# ============================================================
# 代理商财务系统 · 从零一键安装（宝塔 / Linux）
# 用法：
#   bash deploy/install.sh
# 前置条件：
#   1. 宝塔已安装 Nginx、MySQL、Node.js 20、PM2
#   2. 已在宝塔面板创建好数据库（utf8mb4）
#   3. 服务器可访问 npm 镜像
# ============================================================
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$APP_DIR"

log(){ echo -e "\n\033[1;32m[$(date +%H:%M:%S)] $*\033[0m"; }
die(){ echo -e "\n\033[1;31m[失败] $*\033[0m" >&2; exit 1; }

echo "============================================================"
echo "  代理商财务系统 · 一键安装"
echo "  安装目录：$APP_DIR"
echo "============================================================"

# ---------- 1. 环境检查 ----------
log "检查环境"
command -v node >/dev/null || die "未安装 Node.js，请先在宝塔安装 Node 20"
command -v npm  >/dev/null || die "未安装 npm"
command -v pm2  >/dev/null || die "未安装 PM2（npm i -g pm2）"
NODE_MAJOR=$(node -p "process.versions.node.split('.')[0]")
[ "$NODE_MAJOR" -ge 18 ] || die "Node.js 版本过低：$(node -v)，需要 18+"

# ---------- 2. 采集配置 ----------
log "填写配置（直接回车使用括号内默认值）"
read -rp "数据库地址 (127.0.0.1): " DB_HOST; DB_HOST=${DB_HOST:-127.0.0.1}
read -rp "数据库端口 (3306): " DB_PORT; DB_PORT=${DB_PORT:-3306}
read -rp "数据库名 (agent_finance): " DB_NAME; DB_NAME=${DB_NAME:-agent_finance}
read -rp "数据库用户名 (finance): " DB_USER; DB_USER=${DB_USER:-finance}
read -rp "数据库密码（明文可见，请核对后再回车）: " DB_PASS; echo "  已输入密码长度: ${#DB_PASS}"
[ -n "$DB_PASS" ] || die "数据库密码不能为空"
read -rp "访问域名或服务器IP: " DOMAIN
[ -n "$DOMAIN" ] || die "域名不能为空"
read -rp "前端端口 (3004): " FE_PORT; FE_PORT=${FE_PORT:-3004}
read -rp "后端端口 (3001): " BE_PORT; BE_PORT=${BE_PORT:-3001}

ENC_PASS=$(node -e "console.log(encodeURIComponent(process.argv[1]))" "$DB_PASS")
JWT=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")

# ---------- 3. 写入环境变量 ----------
log "生成 backend/.env"
cat > backend/.env <<EOF
DATABASE_URL="mysql://${DB_USER}:${ENC_PASS}@${DB_HOST}:${DB_PORT}/${DB_NAME}"
JWT_SECRET="${JWT}"
JWT_EXPIRES_IN="7d"
BACKEND_PORT=${BE_PORT}
BACKEND_HOST=127.0.0.1
CORS_ORIGIN="http://${DOMAIN}"
INVOICE_UPLOAD_DIR="./storage/invoices"
EOF

# ---------- 4. 安装依赖 ----------
log "配置 npm 镜像"
npm config set registry https://registry.npmmirror.com

log "安装后端依赖（约 2-5 分钟）"
cd backend
npm install
npx prisma generate

log "执行数据库迁移"
npx prisma migrate deploy

log "构建后端"
npm run build
[ -f dist/src/main.js ] || die "后端构建失败：缺少 dist/src/main.js"

log "安装前端依赖（约 3-8 分钟）"
cd ../frontend
npm install

log "构建前端（约 2-5 分钟）"
NODE_OPTIONS="--max-old-space-size=2048" npm run build
[ -d .next ] || die "前端构建失败：缺少 .next"

# ---------- 5. 启动 ----------
cd "$APP_DIR"
export PM2_LOG_DIR="${PM2_LOG_DIR:-/www/wwwlogs/pm2}"
mkdir -p "$PM2_LOG_DIR"
mkdir -p backend/storage/invoices

log "启动 PM2 进程"
pm2 delete agent-backend agent-frontend >/dev/null 2>&1 || true
BACKEND_PORT="$BE_PORT" FRONTEND_PORT="$FE_PORT" pm2 start ecosystem.config.js
pm2 save

# ---------- 6. 健康检查 ----------
log "健康检查（最多 60 秒）"
OK=0
for i in $(seq 1 30); do
  CODE=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:${BE_PORT}/api/health" || true)
  [ "$CODE" = "200" ] && OK=1 && break
  sleep 2
done
[ "$OK" = "1" ] || die "后端未通过健康检查，查看日志：pm2 logs agent-backend --lines 100"

FE_CODE=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:${FE_PORT}/" || true)

cat <<EOF

============================================================
 安装完成
------------------------------------------------------------
 后端健康检查：200（端口 ${BE_PORT}）
 前端访问：  ${FE_CODE}（端口 ${FE_PORT}）
 PM2：        pm2 list
 日志：       pm2 logs agent-backend --lines 100
------------------------------------------------------------
 最后一步：在宝塔新建站点并配置反向代理
   /api/  →  http://127.0.0.1:${BE_PORT}/api/
   /      →  http://127.0.0.1:${FE_PORT}
 详细配置见 deploy/生产部署手册.md 第 7 节
============================================================
EOF

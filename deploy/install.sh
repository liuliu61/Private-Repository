#!/usr/bin/env bash
# ============================================================
# 代理商财务系统 · 从零一键安装（宝塔 / Linux）
#
# 交互式安装：
#   bash deploy/install.sh
#
# 全自动安装（推荐，一条命令跑完）：
#   AF_DB_PASS='数据库密码' AF_DOMAIN='qd.yqjxa.cn' bash deploy/install.sh --yes
#
# 可选环境变量（不填则用括号内默认值）：
#   AF_DB_HOST=127.0.0.1  AF_DB_PORT=3306
#   AF_DB_NAME=agent_finance  AF_DB_USER=finance
#   AF_DB_PASS=必填  AF_DOMAIN=必填
#   AF_FE_PORT=3004  AF_BE_PORT=3001
#
# 前置条件：
#   1. 宝塔已安装 Nginx、MySQL、Node.js、PM2
#   2. 已在宝塔面板创建好数据库（utf8mb4）
#   3. 服务器可访问 npm 镜像
# ============================================================
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$APP_DIR"

AUTO=0
for arg in "$@"; do
  case "$arg" in
    --yes|-y) AUTO=1 ;;
  esac
done

log(){ echo -e "\n\033[1;32m[$(date +%H:%M:%S)] $*\033[0m"; }
die(){ echo -e "\n\033[1;31m[失败] $*\033[0m" >&2; exit 1; }

echo "============================================================"
echo "  代理商财务系统 · 一键安装"
echo "  安装目录：$APP_DIR"
echo "  模式：$([ "$AUTO" = 1 ] && echo 全自动 || echo 交互式)"
echo "============================================================"

# ---------- 1. 环境检查 ----------
log "检查环境"
command -v node >/dev/null || die "未安装 Node.js，请先在宝塔安装 Node 20（或 export PATH=/www/server/nodejs/v24.23.0/bin:\$PATH）"
command -v npm  >/dev/null || die "未安装 npm"
command -v pm2  >/dev/null || die "未安装 PM2（npm i -g pm2）"
NODE_MAJOR=$(node -p "process.versions.node.split('.')[0]")
[ "$NODE_MAJOR" -ge 18 ] || die "Node.js 版本过低：$(node -v)，需要 18+"

# ---------- 2. 采集配置 ----------
log "读取配置（未传环境变量时逐项询问，直接回车用默认值）"
if [ -z "${AF_DB_HOST:-}" ]; then
  if [ "$AUTO" = 1 ]; then AF_DB_HOST=127.0.0.1; else read -rp "数据库地址 (127.0.0.1): " AF_DB_HOST; AF_DB_HOST=${AF_DB_HOST:-127.0.0.1}; fi
fi
if [ -z "${AF_DB_PORT:-}" ]; then
  if [ "$AUTO" = 1 ]; then AF_DB_PORT=3306; else read -rp "数据库端口 (3306): " AF_DB_PORT; AF_DB_PORT=${AF_DB_PORT:-3306}; fi
fi
if [ -z "${AF_DB_NAME:-}" ]; then
  if [ "$AUTO" = 1 ]; then AF_DB_NAME=agent_finance; else read -rp "数据库名 (agent_finance): " AF_DB_NAME; AF_DB_NAME=${AF_DB_NAME:-agent_finance}; fi
fi
if [ -z "${AF_DB_USER:-}" ]; then
  if [ "$AUTO" = 1 ]; then AF_DB_USER=finance; else read -rp "数据库用户名 (finance): " AF_DB_USER; AF_DB_USER=${AF_DB_USER:-finance}; fi
fi
if [ -z "${AF_DB_PASS:-}" ]; then
  [ "$AUTO" = 1 ] && die "全自动模式必须提供 AF_DB_PASS，例如：AF_DB_PASS='xxx' AF_DOMAIN='qd.yqjxa.cn' bash deploy/install.sh --yes"
  read -rp "数据库密码（明文可见，请核对后再回车）: " AF_DB_PASS
  echo "  已输入密码长度: ${#AF_DB_PASS}"
fi
[ -n "$AF_DB_PASS" ] || die "数据库密码不能为空"

if [ -z "${AF_DOMAIN:-}" ]; then
  [ "$AUTO" = 1 ] && die "全自动模式必须提供 AF_DOMAIN，例如：AF_DOMAIN='qd.yqjxa.cn'"
  read -rp "访问域名或服务器IP: " AF_DOMAIN
fi
[ -n "$AF_DOMAIN" ] || die "域名不能为空"

if [ -z "${AF_FE_PORT:-}" ]; then
  if [ "$AUTO" = 1 ]; then AF_FE_PORT=3004; else read -rp "前端端口 (3004): " AF_FE_PORT; AF_FE_PORT=${AF_FE_PORT:-3004}; fi
fi
if [ -z "${AF_BE_PORT:-}" ]; then
  if [ "$AUTO" = 1 ]; then AF_BE_PORT=3001; else read -rp "后端端口 (3001): " AF_BE_PORT; AF_BE_PORT=${AF_BE_PORT:-3001}; fi
fi

ENC_PASS=$(node -e "console.log(encodeURIComponent(process.argv[1]))" "$AF_DB_PASS")

# 已存在 .env 时沿用原 JWT_SECRET，避免重装后所有登录态失效
JWT=""
if [ -f backend/.env ]; then
  JWT=$(grep -E '^JWT_SECRET=' backend/.env | head -1 | cut -d= -f2- | tr -d '"' || true)
fi
[ -n "$JWT" ] || JWT=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")

# ---------- 3. 写入环境变量 ----------
log "生成 backend/.env"
mkdir -p backend
cat > backend/.env <<EOF
DATABASE_URL="mysql://${AF_DB_USER}:${ENC_PASS}@${AF_DB_HOST}:${AF_DB_PORT}/${AF_DB_NAME}"
JWT_SECRET="${JWT}"
JWT_EXPIRES_IN="7d"
BACKEND_PORT=${AF_BE_PORT}
BACKEND_HOST=127.0.0.1
CORS_ORIGIN="http://${AF_DOMAIN}"
INVOICE_UPLOAD_DIR="./storage/invoices"
EOF

log "生成 frontend/.env.production"
cat > frontend/.env.production <<EOF
NEXT_PUBLIC_API_URL=/api
EOF

# ---------- 4. 安装依赖 ----------
log "配置 npm 镜像"
npm config set registry https://registry.npmmirror.com

log "安装后端依赖（约 2-5 分钟）"
cd backend
npm install --no-audit --no-fund
npx prisma generate

log "执行数据库迁移"
npx prisma migrate deploy

log "构建后端"
npm run build
[ -f dist/src/main.js ] || die "后端构建失败：缺少 dist/src/main.js"

log "安装前端依赖（约 3-8 分钟）"
cd ../frontend
npm install --no-audit --no-fund

log "构建前端（约 2-5 分钟）"
NEXT_PUBLIC_API_URL=/api NODE_OPTIONS="--max-old-space-size=2048" npm run build
[ -d .next ] || die "前端构建失败：缺少 .next"

# ---------- 5. 启动 ----------
cd "$APP_DIR"
export PM2_LOG_DIR="${PM2_LOG_DIR:-/www/wwwlogs/pm2}"
mkdir -p "$PM2_LOG_DIR" 2>/dev/null || { PM2_LOG_DIR="$APP_DIR/logs/pm2"; mkdir -p "$PM2_LOG_DIR"; export PM2_LOG_DIR; }
mkdir -p backend/storage/invoices

log "清理旧进程与端口"
pm2 delete agent-backend agent-frontend >/dev/null 2>&1 || true
command -v fuser >/dev/null && fuser -k "${AF_BE_PORT}/tcp" "${AF_FE_PORT}/tcp" >/dev/null 2>&1 || true

log "启动 PM2 进程"
BACKEND_PORT="$AF_BE_PORT" FRONTEND_PORT="$AF_FE_PORT" pm2 start ecosystem.config.js
pm2 save

# ---------- 6. 健康检查 ----------
log "健康检查（最多 60 秒）"
OK=0
for i in $(seq 1 30); do
  CODE=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:${AF_BE_PORT}/api/health" || true)
  [ "$CODE" = "200" ] && OK=1 && break
  sleep 2
done
[ "$OK" = "1" ] || die "后端未通过健康检查，查看日志：pm2 logs agent-backend --lines 100"

FE_CODE=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:${AF_FE_PORT}/" || true)

cat <<EOF

============================================================
 安装完成
------------------------------------------------------------
 后端健康检查：200（端口 ${AF_BE_PORT}）
 前端访问：  ${FE_CODE}（端口 ${AF_FE_PORT}）
 PM2：        pm2 list
 日志：       pm2 logs agent-backend --lines 100
------------------------------------------------------------
 Nginx 反向代理（目标地址不带 /api，否则会出现 /api//health）：
   /      →  http://127.0.0.1:${AF_FE_PORT}
   /api   →  http://127.0.0.1:${AF_BE_PORT}
 详细配置见 deploy/生产部署手册.md 第 7 节
============================================================
EOF

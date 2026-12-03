# 代理商财务系统

面向广告代理行业的资金管理、返点结算与发票管理平台。

系统覆盖「银行流水入账 → 客户钱包 → 推广账户充值 → 返点政策 → 服务费对账 → 发票管理 → 多级结算」的完整业务闭环，支持对公/对私分账、授信垫款、多级代理与客户自助门户。

![NestJS](https://img.shields.io/badge/NestJS-11-E0234E)
![Next.js](https://img.shields.io/badge/Next.js-15-000000)
![MySQL](https://img.shields.io/badge/MySQL-8.0-4479A1)
![Prisma](https://img.shields.io/badge/Prisma-6-2D3748)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6)
![License](https://img.shields.io/badge/license-Private-red)

---

## 目录

- [系统组成](#系统组成)
- [功能模块](#功能模块)
- [技术架构](#技术架构)
- [项目结构](#项目结构)
- [本地运行](#本地运行)
- [环境变量](#环境变量)
- [业务规则](#业务规则)
- [接口概览](#接口概览)
- [生产部署](#生产部署)
- [安全基线](#安全基线)
- [开发规范](#开发规范)

---

## 系统组成

系统包含三个独立入口，共用一套后端服务与数据库。

| 入口 | 路径 | 使用者 | 说明 |
|---|---|---|---|
| 管理台 | `/` | 平台管理员、财务、商务 | 全部业务模块与系统配置 |
| 客户门户 | `/c` | 广告客户 | 余额查询、充值申请、退款申请、发票查看 |
| 代理商门户 | `/b` | 下级代理 | 名下客户、充值/退款审批、资金流水、发票 |

界面支持五种显示模式：深邃网格、深海极光、暗夜棱镜、浅色模式、跟随系统。偏好按用户保存至服务端，跨设备同步。

---

## 功能模块

### 资金管理

| 模块 | 说明 |
|---|---|
| 银行流水 | 支持手工录入、文件导入、接口同步；自动匹配客户付款账户，匹配后人工确认 |
| 收款入账 | 对公/对私拆分入账，一笔流水可拆为多行；对公自动生成发票任务，对私不进入发票流程 |
| 收款单退款 | 部分退款审批流；退款额不得超过已入账额；按原收款的对公/对私构成比例冲减 |
| 客户钱包 | 支持充值、退款、调整、期初、授信、垫款、还款、豁免；对公与对私余额独立核算 |
| 推广账户 | 客户推广平台账号管理；充值从客户钱包扣款，按返点自动计算打款金额与利润；退款原路退回 |
| 资金流水 | 整合资金账户、客户钱包、推广账户三类流水，统一查询与导出 |
| 财务调整 | 调整单审批，审批通过后执行资金变动 |

### 客户与合同

| 模块 | 说明 |
|---|---|
| 客户管理 | 客户基础信息维护，支持部门级数据隔离 |
| 客户合同 | 合同全生命周期管理，支持审批、到期提醒、一客多合同、附件上传 |
| 打款账户 | 一个客户可绑定多个付款账户，用于银行流水自动匹配 |
| 开票信息 | 一个客户可维护多条开票抬头；创建发票任务时快照保存 |

### 返点与结算

| 模块 | 说明 |
|---|---|
| 返点政策 | 客户返点政策按版本管理，支持变更审批，审批通过后生效 |
| 端口管理 | 自定义端口及对公/对私双返点政策，充值选端口自动带出成本点 |
| 服务费对账 | 服务费自动扣除入账；对公需开票、对私不开票 |
| 多级结算 | 客户结算、一级代理结算、外采订单结算 |

### 发票管理

| 模块 | 说明 |
|---|---|
| 发票任务 | 待开票 → 审核中 → 待完成开票 → 已完成；驳回可编辑重提，创建人可撤回 |
| 人工开票 | 记录发票号码、代码、开票日期、类型、金额，支持附件 |
| 额度控制 | 可开票金额 = 对公入账金额 − 已开票金额；退款部分相应释放 |
| 边界说明 | 系统仅做流程与记录管理，不调用税务接口，不自动发邮件 |

### 系统管理

| 模块 | 说明 |
|---|---|
| 部门管理 | 树形组织结构，支持数据权限范围配置 |
| 角色权限 | 菜单级与按钮级权限；预置超级管理员、财务、商务等角色 |
| 用户管理 | 用户增删改查、重置密码、角色分配、部门归属 |
| 审计日志 | 关键操作留痕，记录操作人、时间、对象与结果 |

---

## 技术架构

```
┌──────────────────────────────────────────────────────────┐
│  接入层    Nginx（HTTPS 终止 / 反向代理 / 静态资源）        │
└───────────────┬──────────────────────────┬───────────────┘
                │ /api                     │ /
┌───────────────▼──────────────┐  ┌────────▼───────────────┐
│  后端  NestJS 11             │  │  前端  Next.js 15       │
│  JWT + RBAC + class-validator│  │  React 19 + Ant Design 5│
│  Prisma ORM                  │  │  Tailwind CSS 4         │
└───────────────┬──────────────┘  └────────────────────────┘
                │
┌───────────────▼──────────────┐
│  数据层  MySQL 8 / MariaDB 10.6+                          │
└──────────────────────────────────────────────────────────┘
```

### 设计原则

- **金额精确**：金额字段使用 `DECIMAL(20,2)` 与 Prisma `Decimal`，最终财务计算不使用 JavaScript 浮点数。
- **流水不可变**：正式流水不修改、不删除，纠错通过反向流水或调整单完成。
- **服务端鉴权**：所有接口执行 JWT 认证、权限校验与组织数据范围隔离，不依赖前端隐藏入口。
- **快照留痕**：发票任务创建时快照客户开票信息，后续资料变更不影响历史任务。
- **幂等迁移**：数据库结构变更通过 Prisma Migration 管理，增量脚本可重复执行。

---

## 项目结构

```
agent-finance/
├── backend/                     # NestJS 后端
│   ├── src/
│   │   ├── auth/                # 登录、JWT、改密、偏好
│   │   ├── business/            # 客户、钱包、推广账户、流水、收款、发票
│   │   ├── business-ext/        # 合同、打款账户、服务费、政策变更、退款
│   │   ├── system/              # 部门、角色、用户
│   │   ├── portal/              # 客户门户 / 代理商门户
│   │   ├── cashflow/            # 资金流水
│   │   ├── rebate/              # 返点政策
│   │   ├── consumption/         # 消耗分析
│   │   ├── channel/             # 渠道与端口
│   │   ├── service-order/       # 服务订单
│   │   └── common/              # 过滤器、拦截器、工具
│   └── prisma/
│       ├── schema.prisma        # 数据模型
│       └── migrations/          # 数据库迁移
├── frontend/                    # Next.js 前端
│   └── app/
│       ├── page.tsx             # 管理台
│       ├── c/                   # 客户门户
│       ├── b/                   # 代理商门户
│       ├── login/               # 登录
│       └── components/          # 公共组件
├── deploy/                      # 部署手册与脚本
├── sql/                         # 增量 SQL
├── services/ocr-service/        # 发票 OCR（可选）
├── ecosystem.config.js          # PM2 配置
└── README.md
```

---

## 本地运行

### 环境要求

| 依赖 | 版本 |
|---|---|
| Node.js | ≥ 20 |
| npm | ≥ 9 |
| MySQL | 8.0+ 或 MariaDB 10.6+ |

### 1. 初始化数据库

创建数据库（字符集 `utf8mb4`），并在 `backend/.env` 中配置连接串，参见[环境变量](#环境变量)。

### 2. 启动后端

```bash
cd backend
npm ci
npx prisma generate
npx prisma migrate deploy
npm run prisma:seed     # 初始化基础数据与管理员账号
npm run start:dev
```

后端默认监听 `http://127.0.0.1:3001`，健康检查 `GET /api/health`。

### 3. 启动前端

```bash
cd frontend
npm ci
npm run dev
```

前端默认监听 `http://localhost:3000`，通过 `NEXT_PUBLIC_API_URL` 指向后端。

> 初始管理员账号由种子脚本创建。首次登录后须立即修改密码。

---

## 环境变量

### backend/.env

```env
# 数据库（MySQL / MariaDB）
DATABASE_URL="mysql://<user>:<password>@127.0.0.1:3306/agent_finance"

# 认证
JWT_SECRET="<32 字节以上随机字符串>"
JWT_EXPIRES_IN="7d"

# 服务
BACKEND_PORT=3001
BACKEND_HOST=127.0.0.1

# 允许的前端来源
CORS_ORIGIN="https://<your-domain>"

# 发票 OCR（可选）
OCR_SERVICE_URL="http://127.0.0.1:8000"
OCR_SERVICE_TIMEOUT_MS=30000

# 文件上传
INVOICE_UPLOAD_DIR="./storage/invoices"
```

生成 JWT Secret：

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### frontend/.env

```env
# 留空或 /api 时走 Nginx 同源反向代理
NEXT_PUBLIC_API_URL="/api"
```

---

## 业务规则

### 价内返点

```
打款金额   = 充值金额 ÷ (1 + 客户返点率)
代理成本   = 充值金额 ÷ (1 + 成本返点率)
利润       = 打款金额 − 代理成本 − 额外费用 − 运营费用
```

### 发票额度

```
可开票金额 = 对公入账金额 − 已开票金额
```

- 对公入账生成发票任务，对私入账不生成。
- 服务费计为额外收入，对公需开票、对私不开票。
- 收款单部分退款后，退款部分不再需要开票。

### 钱包与流水

- 余额只能通过正式流水变更：
  - 人民币资金 → `Transaction`
  - 推广账户币 → `PromotionTransaction`
  - 客户钱包 → `CustomerWalletTransaction`
- 对公、对私余额与总额始终满足：`总额 = 对公 + 对私`。
- 退款、调整等操作须在同一事务内同步更新分类余额与流水。

### 数据权限

- 部门隔离：用户仅可见授权部门范围内的客户、收款、发票等数据。
- 角色控制：菜单与按钮权限由角色决定。
- 超级管理员不受数据范围限制。

---

## 接口概览

统一前缀 `/api`，除登录外均需 `Authorization: Bearer <token>`。

| 分类 | 主要接口 |
|---|---|
| 认证 | `POST /auth/login`、`POST /auth/change-password`、`GET/PUT /auth/preferences/theme` |
| 客户 | `GET/POST /customers`、`GET/PUT/DELETE /customers/:id`、`/customers/:id/invoice-profiles` |
| 钱包 | `GET/POST /customer-wallets`、`POST /customer-wallets/:id/credit`、`/refund`、`/advance/repay`、`/adjust` |
| 收款 | `GET/POST /bank-transactions`、`/receive-records`、`POST /receive-records/:id/confirm` |
| 收款退款 | `GET/POST /receive-refunds`、`POST /receive-refunds/:id/approve`、`/execute` |
| 推广账户 | `GET/POST /promotion-accounts`、`POST /promotion-accounts/:id/credit`、`/refund` |
| 发票 | `GET/POST /invoice-tasks`、`POST /invoice-tasks/:id/submit /approve /reject /revoke /complete` |
| 返点 | `GET/POST /customers/:id/rebate-policies`、`GET/POST /suppliers/:id/rebate-policies` |
| 结算 | `GET/POST /settlements/customer`、`/settlements/supplier` |
| 系统 | `GET/POST /departments`、`/roles`、`/users`、`PUT /roles/:id/permissions` |
| 门户 | `POST /portal/login`、`GET /portal/me`、`/portal/admin/*`、`/portal/b/*` |

具体字段与返回结构以代码与前端调用为准。

---

## 生产部署

推荐环境：Linux + 宝塔面板 + Nginx + MySQL 8 + Node.js 20 + PM2。

完整步骤见 [`deploy/生产部署手册.md`](deploy/生产部署手册.md)，要点：

1. 创建数据库（`utf8mb4`），配置 `backend/.env`。
2. 安装依赖并生成 Prisma Client。
3. 空库执行 `npx prisma migrate deploy` 全量建表；存量库仅执行 `sql/` 下的幂等增量脚本。
4. 构建前后端，使用 PM2 启动（后端 3001，前端 3004）。
5. Nginx 将 `/api` 反代至后端，`/` 反代至前端，配置 HTTPS。

日常升级：

```bash
bash deploy/oneclick-upgrade.sh --skip-pull
```

脚本会依次完成数据库备份、结构升级、构建、重启与健康检查。

> 数据库结构不会由应用自动创建或修改，上线前必须执行迁移。

---

## 安全基线

- 首次部署后立即修改初始管理员密码，并启用强密码策略。
- `JWT_SECRET` 使用随机生成的长字符串，禁止使用示例值。
- 数据库仅监听 `127.0.0.1`，不对公网开放。
- 生产密钥通过环境变量注入，不进入代码仓库。
- 全站启用 HTTPS，关闭不安全 TLS 版本。
- 防火墙仅放行 80/443 与受限 SSH 端口。
- 配置数据库定时备份，并定期验证可恢复性。
- 定期检查服务器进程、容器与计划任务，发现异常立即处置。

---

## 开发规范

### 分支

- `main`：稳定分支，禁止直接提交与强制推送。
- `feature/*`：功能开发。
- `fix/*`：缺陷修复。

### 提交信息

```
feat: 新功能
fix: 缺陷修复
docs: 文档更新
refactor: 重构
perf: 性能优化
test: 测试
chore: 构建与依赖
```

### 约定

- 财务口径不臆测，不确定项标注并确认后再实现。
- 生产库结构变更必须通过 Prisma Migration，禁止 `db push`。
- 密码、密钥、Token、真实域名与服务器信息不得提交至仓库。
- 单个提交聚焦一个逻辑任务，不混入无关格式化或临时文件。

---

## 许可证

私有项目，未经授权不得复制、分发或用于商业用途。

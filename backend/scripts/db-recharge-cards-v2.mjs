#!/usr/bin/env node
/**
 * 收款银行卡 v2：组织隔离 + 充值单快照 + 可见性名单（幂等，可重复执行）
 * 1) recharge_account_configs 增加 organization_id（按客户归属组织回填）
 * 2) recharge_account_customers 增加 kind（INCLUDE 指定可见 / EXCLUDE 排除）
 * 3) recharge_requests 增加收款卡快照字段
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(here, '..');
const envPath = path.join(backendDir, '.env');

function loadEnv(file) {
  if (!fs.existsSync(file)) return;
  for (const raw of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

loadEnv(envPath);

if (!process.env.DATABASE_URL) {
  console.error('✗ 没有找到 DATABASE_URL，请确认 backend/.env 存在且已配置');
  process.exit(1);
}

const ok = (m) => console.log(`\x1b[32m✓\x1b[0m ${m}`);
const info = (m) => console.log(`\x1b[36m·\x1b[0m ${m}`);

const { PrismaClient } = await import('@prisma/client');
const prisma = new PrismaClient();

async function columns(table) {
  const rows = await prisma.$queryRawUnsafe(
    `SELECT COLUMN_NAME AS name FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
    table,
  );
  return new Set(rows.map((r) => r.name || r.NAME));
}

async function indexExists(table, index) {
  const rows = await prisma.$queryRawUnsafe(
    `SELECT COUNT(*) AS cnt FROM information_schema.STATISTICS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?`,
    table,
    index,
  );
  return Number(rows[0]?.cnt ?? rows[0]?.CNT ?? 0) > 0;
}

async function constraintExists(table, name) {
  const rows = await prisma.$queryRawUnsafe(
    `SELECT COUNT(*) AS cnt FROM information_schema.TABLE_CONSTRAINTS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND CONSTRAINT_NAME = ?`,
    table,
    name,
  );
  return Number(rows[0]?.cnt ?? rows[0]?.CNT ?? 0) > 0;
}

async function main() {
  // ---------- 1. 银行卡组织隔离 ----------
  const cardCols = await columns('recharge_account_configs');
  if (!cardCols.has('organization_id')) {
    await prisma.$executeRawUnsafe(
      'ALTER TABLE `recharge_account_configs` ADD COLUMN `organization_id` VARCHAR(36) NULL AFTER `id`',
    );
    ok('已新增 organization_id 列');
  }

  if (!(await indexExists('recharge_account_configs', 'recharge_account_configs_org_type_status_idx'))) {
    await prisma.$executeRawUnsafe(
      'ALTER TABLE `recharge_account_configs` ADD INDEX `recharge_account_configs_org_type_status_idx`(`organization_id`, `config_type`, `status`)',
    );
    ok('已新增组织+类型+状态索引');
  }

  // 回填：优先取客户最多的归属组织，其次第一个启用组织
  const filledByCustomer = await prisma.$executeRawUnsafe(
    `UPDATE \`recharge_account_configs\`
        SET \`organization_id\` = (
          SELECT \`agent_id\` FROM \`customers\`
           WHERE \`agent_id\` IS NOT NULL
           GROUP BY \`agent_id\`
           ORDER BY COUNT(*) DESC
           LIMIT 1
        )
      WHERE \`organization_id\` IS NULL`,
  );
  const filledByOrg = await prisma.$executeRawUnsafe(
    `UPDATE \`recharge_account_configs\`
        SET \`organization_id\` = (
          SELECT \`id\` FROM \`organizations\` WHERE \`status\` = 'ACTIVE' ORDER BY \`created_at\` ASC LIMIT 1
        )
      WHERE \`organization_id\` IS NULL`,
  );
  if (filledByCustomer + filledByOrg > 0) ok(`已回填 ${filledByCustomer + filledByOrg} 张卡的组织归属`);

  // ---------- 2. 可见名单类型 ----------
  const linkCols = await columns('recharge_account_customers');
  if (!linkCols.has('kind')) {
    await prisma.$executeRawUnsafe(
      "ALTER TABLE `recharge_account_customers` ADD COLUMN `kind` ENUM('INCLUDE','EXCLUDE') NOT NULL DEFAULT 'INCLUDE' AFTER `customer_id`",
    );
    ok('已新增 kind 列（默认 INCLUDE）');
  }

  // ---------- 3. 充值单收款卡快照 ----------
  const reqCols = await columns('recharge_requests');
  const addReqCol = async (name, ddl) => {
    if (reqCols.has(name)) return;
    await prisma.$executeRawUnsafe(ddl);
    ok(`recharge_requests 已新增 ${name}`);
  };
  await addReqCol('recharge_account_id', 'ALTER TABLE `recharge_requests` ADD COLUMN `recharge_account_id` VARCHAR(36) NULL AFTER `port_id`');
  await addReqCol('recharge_card_label', 'ALTER TABLE `recharge_requests` ADD COLUMN `recharge_card_label` VARCHAR(60) NULL AFTER `recharge_account_id`');
  await addReqCol('recharge_bank_name', 'ALTER TABLE `recharge_requests` ADD COLUMN `recharge_bank_name` VARCHAR(100) NULL AFTER `recharge_card_label`');
  await addReqCol('recharge_account_name', 'ALTER TABLE `recharge_requests` ADD COLUMN `recharge_account_name` VARCHAR(100) NULL AFTER `recharge_bank_name`');
  await addReqCol('recharge_account_no', 'ALTER TABLE `recharge_requests` ADD COLUMN `recharge_account_no` VARCHAR(50) NULL AFTER `recharge_account_name`');

  if (!(await indexExists('recharge_requests', 'recharge_requests_recharge_account_id_idx'))) {
    await prisma.$executeRawUnsafe(
      'ALTER TABLE `recharge_requests` ADD INDEX `recharge_requests_recharge_account_id_idx`(`recharge_account_id`)',
    );
    ok('已新增充值单收款卡索引');
  }

  if (!(await constraintExists('recharge_requests', 'recharge_requests_recharge_account_id_fkey'))) {
    await prisma.$executeRawUnsafe(
      'ALTER TABLE `recharge_requests` ADD CONSTRAINT `recharge_requests_recharge_account_id_fkey` FOREIGN KEY (`recharge_account_id`) REFERENCES `recharge_account_configs`(`id`) ON DELETE SET NULL ON UPDATE CASCADE',
    );
    ok('已新增充值单→银行卡外键（删除卡时置空，快照保留）');
  }

  // ---------- 4. 独立权限码 ----------
  await prisma.permission.upsert({
    where: { code: 'FINANCE_RECHARGE_ACCOUNT_MANAGE' },
    update: {},
    create: {
      code: 'FINANCE_RECHARGE_ACCOUNT_MANAGE',
      name: '收款账户管理',
      actionType: 'EDIT',
      description: '允许新增/编辑/停用收款银行卡并分配客户（可不给系统管理权限）',
    },
  });
  ok('已确保存在权限码 FINANCE_RECHARGE_ACCOUNT_MANAGE');

  info('完成：可重复执行，不会重复加列/建索引');
}

main()
  .catch((e) => {
    console.error('✗ 执行失败：', e.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

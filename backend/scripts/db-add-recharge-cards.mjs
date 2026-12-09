#!/usr/bin/env node
/**
 * 给生产库补「多银行卡 + 客户分配」结构（幂等，可重复执行）
 * 1) recharge_account_configs 去掉 config_type 唯一索引，允许同类型多张卡
 * 2) 增补 card_label / status / sort_order / created_at 列
 * 3) 新建 recharge_account_customers 关联表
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

let PrismaClient;
try {
  const mod = await import('@prisma/client');
  PrismaClient = mod.PrismaClient || mod.default?.PrismaClient;
  if (!PrismaClient) throw new Error('PrismaClient not exported');
} catch {
  console.error('✗ 找不到 @prisma/client，请先在 backend 目录执行 npm ci');
  process.exit(1);
}

const prisma = new PrismaClient();

async function columns() {
  const rows = await prisma.$queryRawUnsafe(
    `SELECT COLUMN_NAME AS name FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'recharge_account_configs'`,
  );
  return new Set(rows.map((r) => r.name || r.NAME));
}

async function uniqueIndexesOnType() {
  const rows = await prisma.$queryRawUnsafe(
    `SELECT INDEX_NAME AS name FROM information_schema.STATISTICS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'recharge_account_configs'
        AND COLUMN_NAME = 'config_type' AND NON_UNIQUE = 0
      GROUP BY INDEX_NAME`,
  );
  return rows.map((r) => r.name || r.NAME).filter((n) => n !== 'PRIMARY');
}

async function tableExists(name) {
  const rows = await prisma.$queryRawUnsafe(
    `SELECT COUNT(*) AS cnt FROM information_schema.TABLES
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
    name,
  );
  return Number(rows[0]?.cnt ?? rows[0]?.CNT ?? 0) > 0;
}

async function main() {
  const existing = await columns();

  for (const idx of await uniqueIndexesOnType()) {
    await prisma.$executeRawUnsafe(`ALTER TABLE \`recharge_account_configs\` DROP INDEX \`${idx}\``);
    ok(`已删除 config_type 唯一索引 ${idx}，同类型可建多张卡`);
  }

  if (!existing.has('card_label')) {
    await prisma.$executeRawUnsafe("ALTER TABLE `recharge_account_configs` ADD COLUMN `card_label` VARCHAR(60) NULL AFTER `config_type`");
    ok('已新增 card_label 列');
  }
  if (!existing.has('status')) {
    await prisma.$executeRawUnsafe("ALTER TABLE `recharge_account_configs` ADD COLUMN `status` ENUM('ENABLED','DISABLED') NOT NULL DEFAULT 'ENABLED' AFTER `remark`");
    ok('已新增 status 列');
  }
  if (!existing.has('sort_order')) {
    await prisma.$executeRawUnsafe('ALTER TABLE `recharge_account_configs` ADD COLUMN `sort_order` INT NOT NULL DEFAULT 0 AFTER `status`');
    ok('已新增 sort_order 列');
  }
  if (!existing.has('created_at')) {
    await prisma.$executeRawUnsafe('ALTER TABLE `recharge_account_configs` ADD COLUMN `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) AFTER `updated_by`');
    ok('已新增 created_at 列');
  }

  if (!(await tableExists('recharge_account_customers'))) {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE \`recharge_account_customers\` (
        \`id\` VARCHAR(36) NOT NULL,
        \`account_id\` VARCHAR(36) NOT NULL,
        \`customer_id\` VARCHAR(36) NOT NULL,
        \`created_at\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        UNIQUE INDEX \`recharge_account_customers_account_id_customer_id_key\`(\`account_id\`, \`customer_id\`),
        INDEX \`recharge_account_customers_customer_id_idx\`(\`customer_id\`),
        PRIMARY KEY (\`id\`)
      ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
    `);
    await prisma.$executeRawUnsafe(`
      ALTER TABLE \`recharge_account_customers\`
        ADD CONSTRAINT \`recharge_account_customers_account_id_fkey\`
          FOREIGN KEY (\`account_id\`) REFERENCES \`recharge_account_configs\`(\`id\`) ON DELETE CASCADE ON UPDATE CASCADE
    `);
    await prisma.$executeRawUnsafe(`
      ALTER TABLE \`recharge_account_customers\`
        ADD CONSTRAINT \`recharge_account_customers_customer_id_fkey\`
          FOREIGN KEY (\`customer_id\`) REFERENCES \`customers\`(\`id\`) ON DELETE CASCADE ON UPDATE CASCADE
    `);
    ok('已创建 recharge_account_customers 关联表');
  }

  info('完成：可重复执行，不会重复加列/建表');
}

main()
  .catch((e) => {
    console.error('✗ 执行失败：', e.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

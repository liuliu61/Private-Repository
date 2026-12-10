#!/usr/bin/env node
/**
 * 发票任务绑定收款单（幂等，可重复执行）
 * invoice_tasks 新增 receive_record_id 列 + 索引 + 外键，
 * 让开票任务在提交/通过/驳回/完成时能够占用、结算、释放收款单开票额度。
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
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'invoice_tasks'`,
  );
  return new Set(rows.map((r) => r.name || r.NAME));
}

async function indexes() {
  const rows = await prisma.$queryRawUnsafe(
    `SELECT DISTINCT INDEX_NAME AS name FROM information_schema.STATISTICS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'invoice_tasks'`,
  );
  return new Set(rows.map((r) => r.name || r.NAME));
}

async function constraintExists(table, name) {
  const rows = await prisma.$queryRawUnsafe(
    `SELECT COUNT(*) AS cnt FROM information_schema.TABLE_CONSTRAINTS
      WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = ? AND CONSTRAINT_NAME = ? AND CONSTRAINT_TYPE = 'FOREIGN KEY'`,
    table,
    name,
  );
  return Number(rows[0]?.cnt || rows[0]?.CNT || 0) > 0;
}

async function main() {
  const existing = await columns();

  if (!existing.has('receive_record_id')) {
    await prisma.$executeRawUnsafe(
      'ALTER TABLE `invoice_tasks` ADD COLUMN `receive_record_id` VARCHAR(36) NULL AFTER `customer_id`',
    );
    ok('已新增 invoice_tasks.receive_record_id 列');
  }

  if (!(await indexes()).has('invoice_tasks_receive_record_id_idx')) {
    await prisma.$executeRawUnsafe(
      'ALTER TABLE `invoice_tasks` ADD INDEX `invoice_tasks_receive_record_id_idx`(`receive_record_id`)',
    );
    ok('已新增 receive_record_id 索引');
  }

  if (!(await constraintExists('invoice_tasks', 'invoice_tasks_receive_record_id_fkey'))) {
    await prisma.$executeRawUnsafe(
      'ALTER TABLE `invoice_tasks` ADD CONSTRAINT `invoice_tasks_receive_record_id_fkey` FOREIGN KEY (`receive_record_id`) REFERENCES `receive_records`(`id`) ON DELETE SET NULL ON UPDATE CASCADE',
    );
    ok('已新增 receive_record_id 外键');
  }

  info('完成：可重复执行，不会重复加列/索引/外键');
}

main()
  .catch((e) => {
    console.error('✗ 执行失败：', e.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

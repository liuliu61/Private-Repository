#!/usr/bin/env node
/**
 * 给生产库补 customers.owner_id 列与索引（幂等，可重复执行）
 *
 * 用法（在 backend 目录下）：
 *   node scripts/db-add-customer-owner.mjs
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
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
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

async function columnExists() {
  const rows = await prisma.$queryRawUnsafe(
    `SELECT COUNT(*) AS cnt
       FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'customers'
        AND COLUMN_NAME = 'owner_id'`,
  );
  return Number(rows[0]?.cnt ?? rows[0]?.CNT ?? 0) > 0;
}

async function indexExists() {
  const rows = await prisma.$queryRawUnsafe(
    `SELECT COUNT(*) AS cnt
       FROM information_schema.STATISTICS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'customers'
        AND INDEX_NAME = 'customers_owner_id_idx'`,
  );
  return Number(rows[0]?.cnt ?? rows[0]?.CNT ?? 0) > 0;
}

try {
  console.log('\n检查生产库 customers.owner_id …');
  if (await columnExists()) {
    ok('owner_id 列已存在，无需变更');
  } else {
    info('owner_id 列不存在，开始添加 …');
    await prisma.$executeRawUnsafe(
      'ALTER TABLE `customers` ADD COLUMN `owner_id` VARCHAR(36) NULL',
    );
    if (!(await columnExists())) {
      console.error('✗ 执行后仍未检测到该列，请检查数据库账号是否有 ALTER 权限');
      process.exit(1);
    }
    ok('已添加 customers.owner_id VARCHAR(36) NULL');
  }

  if (await indexExists()) {
    ok('owner_id 索引已存在');
  } else {
    info('补 owner_id 索引 …');
    await prisma.$executeRawUnsafe(
      'ALTER TABLE `customers` ADD INDEX `customers_owner_id_idx` (`owner_id`)',
    );
    ok('已添加 customers_owner_id_idx');
  }

  const [{ cnt }] = await prisma.$queryRawUnsafe(
    'SELECT COUNT(*) AS cnt FROM `customers`',
  );
  ok(`customers 表可正常读取，共 ${Number(cnt)} 条记录`);
  console.log('\n数据库准备完成。\n');
} catch (error) {
  console.error('\n✗ 数据库变更失败：', error?.message || error);
  console.error('  常见原因：DATABASE_URL 错误、数据库未启动、账号没有 ALTER 权限');
  process.exit(1);
} finally {
  await prisma.$disconnect();
}

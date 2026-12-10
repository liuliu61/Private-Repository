import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * 启动时幂等补齐关键列，避免「代码已更新、数据库没跑脚本」导致整页 500。
 * 只做 ADD COLUMN，不改已有数据；失败只告警，不阻塞启动。
 */
@Injectable()
export class SchemaBootstrapService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SchemaBootstrapService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onApplicationBootstrap() {
    try {
      await this.ensureColumn('recharge_requests', 'recharge_account_id', 'ALTER TABLE `recharge_requests` ADD COLUMN `recharge_account_id` VARCHAR(36) NULL');
      await this.ensureColumn('recharge_requests', 'recharge_card_label', 'ALTER TABLE `recharge_requests` ADD COLUMN `recharge_card_label` VARCHAR(60) NULL');
      await this.ensureColumn('recharge_requests', 'recharge_bank_name', 'ALTER TABLE `recharge_requests` ADD COLUMN `recharge_bank_name` VARCHAR(100) NULL');
      await this.ensureColumn('recharge_requests', 'recharge_account_name', 'ALTER TABLE `recharge_requests` ADD COLUMN `recharge_account_name` VARCHAR(100) NULL');
      await this.ensureColumn('recharge_requests', 'recharge_account_no', 'ALTER TABLE `recharge_requests` ADD COLUMN `recharge_account_no` VARCHAR(50) NULL');
      await this.ensureColumn('invoice_tasks', 'receive_record_id', 'ALTER TABLE `invoice_tasks` ADD COLUMN `receive_record_id` VARCHAR(36) NULL');
    } catch (error) {
      this.logger.warn(`数据库结构自检失败（请手动执行 deploy 脚本）：${error instanceof Error ? error.message : String(error)}`);
    }
  }

  private async ensureColumn(table: string, column: string, ddl: string) {
    const rows = await this.prisma.$queryRawUnsafe<Array<{ name: string }>>(
      `SELECT COLUMN_NAME AS name FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
      table,
      column,
    );
    if (rows.length > 0) return;
    await this.prisma.$executeRawUnsafe(ddl);
    this.logger.log(`已自动补齐缺失字段 ${table}.${column}`);
  }
}

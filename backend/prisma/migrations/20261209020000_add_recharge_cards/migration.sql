-- 多银行卡 + 客户分配
-- 1) 去掉 config_type 唯一约束，允许同一类型配置多张卡
ALTER TABLE `recharge_account_configs` DROP INDEX `recharge_account_configs_config_type_key`;

-- 2) 增补字段
ALTER TABLE `recharge_account_configs`
  ADD COLUMN `card_label` VARCHAR(60) NULL AFTER `config_type`,
  ADD COLUMN `status` ENUM('ENABLED', 'DISABLED') NOT NULL DEFAULT 'ENABLED' AFTER `remark`,
  ADD COLUMN `sort_order` INTEGER NOT NULL DEFAULT 0 AFTER `status`,
  ADD COLUMN `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) AFTER `updated_by`;

CREATE INDEX `recharge_account_configs_config_type_status_idx` ON `recharge_account_configs`(`config_type`, `status`);

-- 3) 银行卡与客户的分配关系（无记录 = 公共卡）
CREATE TABLE `recharge_account_customers` (
    `id` VARCHAR(36) NOT NULL,
    `account_id` VARCHAR(36) NOT NULL,
    `customer_id` VARCHAR(36) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `recharge_account_customers_account_id_customer_id_key`(`account_id`, `customer_id`),
    INDEX `recharge_account_customers_customer_id_idx`(`customer_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `recharge_account_customers`
  ADD CONSTRAINT `recharge_account_customers_account_id_fkey`
    FOREIGN KEY (`account_id`) REFERENCES `recharge_account_configs`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `recharge_account_customers`
  ADD CONSTRAINT `recharge_account_customers_customer_id_fkey`
    FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

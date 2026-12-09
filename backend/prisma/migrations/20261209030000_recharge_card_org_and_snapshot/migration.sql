-- 收款银行卡 v2：组织隔离 + 充值单快照 + 可见性名单
ALTER TABLE `recharge_account_configs`
  ADD COLUMN `organization_id` VARCHAR(36) NULL AFTER `id`,
  ADD INDEX `recharge_account_configs_org_type_status_idx`(`organization_id`, `config_type`, `status`);

UPDATE `recharge_account_configs`
   SET `organization_id` = (
     SELECT `agent_id` FROM `customers`
      WHERE `agent_id` IS NOT NULL
      GROUP BY `agent_id`
      ORDER BY COUNT(*) DESC
      LIMIT 1
   )
 WHERE `organization_id` IS NULL;

ALTER TABLE `recharge_account_customers`
  ADD COLUMN `kind` ENUM('INCLUDE','EXCLUDE') NOT NULL DEFAULT 'INCLUDE' AFTER `customer_id`;

ALTER TABLE `recharge_requests`
  ADD COLUMN `recharge_account_id` VARCHAR(36) NULL AFTER `port_id`,
  ADD COLUMN `recharge_card_label` VARCHAR(60) NULL AFTER `recharge_account_id`,
  ADD COLUMN `recharge_bank_name` VARCHAR(100) NULL AFTER `recharge_card_label`,
  ADD COLUMN `recharge_account_name` VARCHAR(100) NULL AFTER `recharge_bank_name`,
  ADD COLUMN `recharge_account_no` VARCHAR(50) NULL AFTER `recharge_account_name`,
  ADD INDEX `recharge_requests_recharge_account_id_idx`(`recharge_account_id`),
  ADD CONSTRAINT `recharge_requests_recharge_account_id_fkey`
    FOREIGN KEY (`recharge_account_id`) REFERENCES `recharge_account_configs`(`id`)
    ON DELETE SET NULL ON UPDATE CASCADE;

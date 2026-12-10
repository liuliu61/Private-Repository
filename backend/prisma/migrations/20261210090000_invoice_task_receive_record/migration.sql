-- 发票任务绑定收款单：用于占用/结算/释放收款单开票额度
ALTER TABLE `invoice_tasks`
  ADD COLUMN `receive_record_id` VARCHAR(36) NULL AFTER `customer_id`;

CREATE INDEX `invoice_tasks_receive_record_id_idx` ON `invoice_tasks`(`receive_record_id`);

ALTER TABLE `invoice_tasks`
  ADD CONSTRAINT `invoice_tasks_receive_record_id_fkey`
  FOREIGN KEY (`receive_record_id`) REFERENCES `receive_records`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;

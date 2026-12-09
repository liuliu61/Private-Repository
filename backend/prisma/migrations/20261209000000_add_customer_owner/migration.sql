ALTER TABLE `customers`
  ADD COLUMN `owner_id` VARCHAR(36) NULL,
  ADD INDEX `customers_owner_id_idx` (`owner_id`);

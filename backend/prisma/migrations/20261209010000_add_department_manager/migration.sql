ALTER TABLE `departments`
  ADD COLUMN `manager_id` VARCHAR(36) NULL,
  ADD INDEX `departments_manager_id_idx` (`manager_id`);

-- 用户显示模式偏好（跨设备同步）
-- 幂等：列已存在时跳过，可安全重复执行
SET @col_exists := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'theme_pref'
);
SET @ddl := IF(@col_exists = 0,
  'ALTER TABLE `users` ADD COLUMN `theme_pref` VARCHAR(20) NULL',
  'SELECT 1');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

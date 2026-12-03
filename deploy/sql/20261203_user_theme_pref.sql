-- ============================================================
-- 生产 MySQL：给 users 表加 theme_pref 列（主题跨设备同步）
--
-- 使用场景：不方便跑脚本时，在宝塔 phpMyAdmin 里直接执行。
-- 特性：幂等，重复执行不会报错。
-- 对应代码版本：cc83119 及之后
-- ============================================================

-- 1) 先看现在有没有这一列（有则返回 0，跳过下面）
SELECT COUNT(*) AS already_exists
  FROM information_schema.COLUMNS
 WHERE TABLE_SCHEMA = DATABASE()
   AND TABLE_NAME   = 'users'
   AND COLUMN_NAME  = 'theme_pref';

-- 2) 不存在才执行 ALTER（MySQL 5.7 / 8.0 通用写法）
SET @exists := (
  SELECT COUNT(*)
    FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = DATABASE()
     AND TABLE_NAME   = 'users'
     AND COLUMN_NAME  = 'theme_pref'
);

SET @ddl := IF(
  @exists = 0,
  'ALTER TABLE `users` ADD COLUMN `theme_pref` VARCHAR(20) NULL COMMENT ''用户主题偏好''',
  'SELECT ''theme_pref 已存在，已跳过'' AS result'
);

PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 3) 复核（应能看到 theme_pref 一行）
SHOW COLUMNS FROM `users` LIKE 'theme_pref';

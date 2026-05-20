USE runmin_salary;

SET @column_exists := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'salary_records'
    AND COLUMN_NAME = 'company_social_security_amount'
);

SET @sql := IF(
  @column_exists = 0,
  'ALTER TABLE salary_records ADD COLUMN company_social_security_amount DECIMAL(10,2) DEFAULT 0 COMMENT ''五险一金公司缴纳部分，仅展示不扣减'' AFTER social_security_amount',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

ALTER TABLE salary_records
  MODIFY social_security_amount DECIMAL(10,2) DEFAULT 0 COMMENT '五险一金个人缴纳部分',
  MODIFY gross_amount DECIMAL(10,2) DEFAULT 0 COMMENT '税前工资',
  MODIFY net_amount DECIMAL(10,2) DEFAULT 0 COMMENT '实发工资';

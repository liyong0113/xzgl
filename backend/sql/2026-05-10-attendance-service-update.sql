USE runmin_salary;

SET @schema_name = DATABASE();
SET @add_overtime_dates = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE salary_records ADD COLUMN overtime_dates TEXT COMMENT ''加班日期，记录具体几月几日'' AFTER overtime_hours',
    'SELECT 1'
  )
  FROM information_schema.columns
  WHERE table_schema = @schema_name
    AND table_name = 'salary_records'
    AND column_name = 'overtime_dates'
);

PREPARE stmt FROM @add_overtime_dates;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

ALTER TABLE salary_records
  MODIFY COLUMN overtime_hours DECIMAL(10,2) DEFAULT 0 COMMENT '加班天数，最小单位0.5天',
  MODIFY COLUMN service_commission DECIMAL(10,2) DEFAULT 0 COMMENT '长者服务绩效提成，金额保留1位小数';

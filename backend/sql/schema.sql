CREATE DATABASE IF NOT EXISTS runmin_salary DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE runmin_salary;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(50) NOT NULL,
  phone VARCHAR(20) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL COMMENT 'admin=管理员,worker=护工',
  status VARCHAR(20) DEFAULT 'active' COMMENT 'active=启用,disabled=停用',
  last_login_at DATETIME NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS workers (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  user_id BIGINT NOT NULL,
  name VARCHAR(50) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  gender VARCHAR(10),
  age INT,
  id_card VARCHAR(30),
  entry_date DATE NULL COMMENT '入职日期',
  job_type VARCHAR(50) COMMENT '岗位类型，如护工、护理员、主管',
  base_salary DECIMAL(10,2) DEFAULT 0 COMMENT '默认基本工资',
  status VARCHAR(20) DEFAULT 'active' COMMENT 'active=在职,disabled=停用,resigned=离职',
  remark TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS salary_records (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  salary_month VARCHAR(7) NOT NULL COMMENT '薪资月份，例如 2026-05',
  worker_id BIGINT NOT NULL COMMENT '护工ID',
  worker_name VARCHAR(50) NOT NULL COMMENT '护工姓名',
  base_salary DECIMAL(10,2) DEFAULT 0 COMMENT '基本工资',
  attendance_days DECIMAL(10,2) DEFAULT 0 COMMENT '出勤天数',
  leave_days DECIMAL(10,2) DEFAULT 0 COMMENT '请假天数',
  absent_days DECIMAL(10,2) DEFAULT 0 COMMENT '旷工天数',
  overtime_hours DECIMAL(10,2) DEFAULT 0 COMMENT '加班天数，最小单位0.5天',
  overtime_dates TEXT COMMENT '加班日期，记录具体几月几日',
  service_count INT DEFAULT 0 COMMENT '服务单数',
  service_hours DECIMAL(10,2) DEFAULT 0 COMMENT '服务小时数',
  service_commission DECIMAL(10,2) DEFAULT 0 COMMENT '长者服务绩效提成，金额保留1位小数',
  performance_score DECIMAL(10,2) DEFAULT 0 COMMENT '绩效评分',
  performance_bonus DECIMAL(10,2) DEFAULT 0 COMMENT '绩效奖金',
  reward_amount DECIMAL(10,2) DEFAULT 0 COMMENT '奖励金额',
  reward_reason TEXT COMMENT '奖励说明',
  deduction_amount DECIMAL(10,2) DEFAULT 0 COMMENT '扣款金额',
  deduction_reason TEXT COMMENT '扣款说明',
  social_security_amount DECIMAL(10,2) DEFAULT 0 COMMENT '五险一金个人缴纳部分',
  company_social_security_amount DECIMAL(10,2) DEFAULT 0 COMMENT '五险一金公司缴纳部分，仅展示不扣减',
  other_deduction_amount DECIMAL(10,2) DEFAULT 0 COMMENT '其他扣款',
  gross_amount DECIMAL(10,2) DEFAULT 0 COMMENT '税前工资',
  net_amount DECIMAL(10,2) DEFAULT 0 COMMENT '实发工资',
  status VARCHAR(20) DEFAULT 'draft' COMMENT 'draft=草稿,published=已发布,confirmed=已确认,feedback=有疑问,paid=已发放,revoked=已撤回',
  published_at DATETIME NULL COMMENT '发布时间',
  confirmed_at DATETIME NULL COMMENT '护工确认时间',
  feedback_at DATETIME NULL COMMENT '护工反馈时间',
  paid_at DATETIME NULL COMMENT '发放时间',
  revoked_at DATETIME NULL COMMENT '撤回时间',
  worker_feedback TEXT COMMENT '护工疑问或反馈',
  feedback_reply TEXT COMMENT '后台反馈回复',
  remark TEXT COMMENT '管理备注',
  created_by BIGINT,
  updated_by BIGINT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_salary_month_worker (salary_month, worker_id)
);

CREATE TABLE IF NOT EXISTS salary_items (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  salary_record_id BIGINT NOT NULL,
  item_type VARCHAR(20) NOT NULL COMMENT 'income=收入项,deduction=扣款项',
  item_name VARCHAR(100) NOT NULL COMMENT '项目名称',
  amount DECIMAL(10,2) DEFAULT 0 COMMENT '金额',
  remark TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS salary_logs (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  salary_record_id BIGINT NOT NULL,
  operator_id BIGINT NOT NULL,
  operator_name VARCHAR(50),
  operator_role VARCHAR(20),
  action VARCHAR(50) NOT NULL COMMENT 'create=创建,update=修改,publish=发布,confirm=确认,feedback=反馈,reply_feedback=回复反馈,paid=标记发放,revoke=撤回,delete=删除',
  before_data TEXT COMMENT '修改前数据JSON',
  after_data TEXT COMMENT '修改后数据JSON',
  remark TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS system_settings (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  setting_key VARCHAR(100) NOT NULL UNIQUE,
  setting_value TEXT,
  remark TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

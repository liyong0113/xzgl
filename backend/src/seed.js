const bcrypt = require('bcryptjs');
const pool = require('./config/db');

async function main() {
  const hash = await bcrypt.hash('123456', 10);
  await pool.query(
    `INSERT INTO users (id,name,phone,password_hash,role,status) VALUES
     (1,'管理员','13800000000',?,'admin','active')
     ON DUPLICATE KEY UPDATE name=VALUES(name), password_hash=VALUES(password_hash), role=VALUES(role), status=VALUES(status)`,
    [hash]
  );
  await pool.query(
    `INSERT INTO users (id,name,phone,password_hash,role,status) VALUES
     (2,'王护理','13900000001',?,'worker','active'),
     (3,'李护理','13900000002',?,'worker','active')
     ON DUPLICATE KEY UPDATE name=VALUES(name), password_hash=VALUES(password_hash), role=VALUES(role), status=VALUES(status)`,
    [hash, hash]
  );
  await pool.query(
    `INSERT INTO workers (id,user_id,name,phone,gender,age,entry_date,job_type,base_salary,status,remark) VALUES
     (1,2,'王护理','13900000001','女',42,'2025-01-10','护工',3000,'active','测试护工'),
     (2,3,'李护理','13900000002','女',39,'2025-03-15','护工',3200,'active','测试护工')
     ON DUPLICATE KEY UPDATE name=VALUES(name), phone=VALUES(phone), base_salary=VALUES(base_salary), status=VALUES(status)`
  );
  await pool.query(
    `INSERT INTO salary_records
     (id,salary_month,worker_id,worker_name,base_salary,attendance_days,service_count,service_hours,
      service_commission,performance_score,performance_bonus,reward_amount,deduction_amount,
      social_security_amount,other_deduction_amount,gross_amount,net_amount,status,published_at,paid_at,created_by,updated_by)
     VALUES
     (1,'2026-05',1,'王护理',3000,26,32,210,800,95,500,200,100,200,0,4500,4200,'published',NOW(),NULL,1,1),
     (2,'2026-04',1,'王护理',3000,25,30,198,700,90,450,100,80,200,0,4250,3970,'paid',DATE_SUB(NOW(), INTERVAL 30 DAY),DATE_SUB(NOW(), INTERVAL 20 DAY),1,1),
     (3,'2026-05',2,'李护理',3200,26,35,225,900,92,480,150,60,220,0,4730,4450,'published',NOW(),NULL,1,1)
     ON DUPLICATE KEY UPDATE net_amount=VALUES(net_amount), status=VALUES(status), published_at=VALUES(published_at), paid_at=VALUES(paid_at)`
  );
  await pool.query(
    `INSERT INTO salary_items (salary_record_id,item_type,item_name,amount,remark)
     SELECT 1,'income','夜班补贴',200,'测试明细'
     WHERE NOT EXISTS (SELECT 1 FROM salary_items WHERE salary_record_id=1 AND item_name='夜班补贴')`
  );
  await pool.query(
    `INSERT INTO system_settings (setting_key,setting_value,remark) VALUES
     ('system_name','润民护工薪资绩效管理系统','系统名称'),
     ('default_password','123456','新护工默认密码'),
     ('salary_notice','薪资发布后可查看，如有疑问请及时反馈。','薪资说明文案')
     ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)`
  );
  console.log('Seed completed. Admin/worker password: 123456');
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

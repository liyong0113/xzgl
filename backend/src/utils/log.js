const pool = require('../config/db');

async function writeSalaryLog(connOrPool, salaryRecordId, operator, action, beforeData, afterData, remark = '') {
  const db = connOrPool || pool;
  await db.query(
    `INSERT INTO salary_logs
      (salary_record_id, operator_id, operator_name, operator_role, action, before_data, after_data, remark)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      salaryRecordId,
      operator.id,
      operator.name,
      operator.role,
      action,
      beforeData ? JSON.stringify(beforeData) : null,
      afterData ? JSON.stringify(afterData) : null,
      remark
    ]
  );
}

module.exports = { writeSalaryLog };

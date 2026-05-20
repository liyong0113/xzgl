const express = require('express');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const XLSX = require('xlsx');
const pool = require('../config/db');
const auth = require('../middleware/auth');
const { ok, fail } = require('../utils/response');
const { calculateSalary } = require('../utils/money');
const { writeSalaryLog } = require('../utils/log');

const router = express.Router();
const adminOnly = auth('admin');
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }
});

const salaryFields = [
  'salary_month', 'worker_id', 'base_salary', 'attendance_days', 'leave_days',
  'absent_days', 'overtime_hours', 'overtime_dates', 'service_count', 'service_hours',
  'service_commission', 'performance_score', 'performance_bonus', 'reward_amount',
  'reward_reason', 'deduction_amount', 'deduction_reason',
  'social_security_amount', 'company_social_security_amount', 'other_deduction_amount', 'remark'
];

function pickSalaryBody(body) {
  const data = {};
  salaryFields.forEach((key) => {
    if (body[key] !== undefined) data[key] = body[key];
  });
  ['attendance_days', 'leave_days', 'absent_days', 'overtime_hours'].forEach((key) => {
    if (data[key] !== undefined) data[key] = Math.round(Number(data[key] || 0) * 2) / 2;
  });
  if (data.service_commission !== undefined) {
    data.service_commission = Math.round(Number(data.service_commission || 0) * 10) / 10;
  }
  data.service_count = 0;
  data.service_hours = 0;
  data.performance_score = 0;
  data.performance_bonus = 0;
  return data;
}

function normalizeItems(items = []) {
  return Array.isArray(items)
    ? items
      .filter((item) => item.item_name && ['income', 'deduction'].includes(item.item_type))
      .map((item) => ({
        item_type: item.item_type,
        item_name: item.item_name,
        amount: Number(item.amount || 0),
        remark: item.remark || ''
      }))
    : [];
}

function cell(row, names, fallback = '') {
  for (const name of names) {
    if (row[name] !== undefined && row[name] !== null && String(row[name]).trim() !== '') return row[name];
  }
  return fallback;
}

function normalizeMonth(value) {
  if (value instanceof Date) {
    return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}`;
  }
  const text = String(value || '').trim();
  if (/^\d{4}-\d{1,2}$/.test(text)) {
    const [year, month] = text.split('-');
    return `${year}-${String(Number(month)).padStart(2, '0')}`;
  }
  if (/^\d{4}\/\d{1,2}$/.test(text)) {
    const [year, month] = text.split('/');
    return `${year}-${String(Number(month)).padStart(2, '0')}`;
  }
  if (/^\d{6}$/.test(text)) return `${text.slice(0, 4)}-${text.slice(4)}`;
  return text;
}

function excelRowToSalary(row) {
  return pickSalaryBody({
    salary_month: normalizeMonth(cell(row, ['薪资月份', '月份', 'salary_month'])),
    base_salary: cell(row, ['基本工资', 'base_salary'], 0),
    attendance_days: cell(row, ['出勤天数', 'attendance_days'], 0),
    leave_days: cell(row, ['请假天数', 'leave_days'], 0),
    absent_days: cell(row, ['旷工天数', 'absent_days'], 0),
    overtime_hours: cell(row, ['加班天数', 'overtime_hours'], 0),
    overtime_dates: cell(row, ['加班日期', 'overtime_dates'], ''),
    service_commission: cell(row, ['长者服务绩效提成', '天服务提成', 'service_commission'], 0),
    reward_amount: cell(row, ['奖励金额', 'reward_amount'], 0),
    reward_reason: cell(row, ['奖励说明', 'reward_reason'], ''),
    deduction_amount: cell(row, ['扣款金额', 'deduction_amount'], 0),
    deduction_reason: cell(row, ['扣款说明', 'deduction_reason'], ''),
    social_security_amount: cell(row, ['五险一金个人缴纳', '个人五险一金', '社保扣款', '社保等扣款', 'social_security_amount'], 0),
    company_social_security_amount: cell(row, ['五险一金公司缴纳', '公司五险一金', '公司缴纳五险一金', 'company_social_security_amount'], 0),
    other_deduction_amount: cell(row, ['其他扣款', 'other_deduction_amount'], 0),
    remark: cell(row, ['备注', '管理备注', 'remark'], '')
  });
}

async function createSalaryDraft(conn, reqUser, worker, data, items, logRemark) {
  const amount = calculateSalary(data, items);
  const [result] = await conn.query(
    `INSERT INTO salary_records
     (salary_month,worker_id,worker_name,base_salary,attendance_days,leave_days,absent_days,overtime_hours,overtime_dates,
      service_count,service_hours,service_commission,performance_score,performance_bonus,reward_amount,
      reward_reason,deduction_amount,deduction_reason,social_security_amount,company_social_security_amount,other_deduction_amount,
      gross_amount,net_amount,status,remark,created_by,updated_by)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'draft',?,?,?)`,
    [
      data.salary_month, worker.id, worker.name, data.base_salary || 0,
      data.attendance_days || 0, data.leave_days || 0, data.absent_days || 0, data.overtime_hours || 0,
      data.overtime_dates || '', data.service_count || 0, data.service_hours || 0, data.service_commission || 0,
      data.performance_score || 0, data.performance_bonus || 0, data.reward_amount || 0,
      data.reward_reason || '', data.deduction_amount || 0, data.deduction_reason || '',
      data.social_security_amount || 0, data.company_social_security_amount || 0, data.other_deduction_amount || 0,
      amount.gross_amount, amount.net_amount, data.remark || '', reqUser.id, reqUser.id
    ]
  );
  await replaceItems(conn, result.insertId, items);
  const after = await getSalaryWithItems(conn, result.insertId);
  await writeSalaryLog(conn, result.insertId, reqUser, 'create', null, after, logRemark);
  return result.insertId;
}

async function replaceItems(conn, salaryId, items) {
  await conn.query('DELETE FROM salary_items WHERE salary_record_id = ?', [salaryId]);
  for (const item of items) {
    await conn.query(
      `INSERT INTO salary_items (salary_record_id, item_type, item_name, amount, remark)
       VALUES (?, ?, ?, ?, ?)`,
      [salaryId, item.item_type, item.item_name, item.amount, item.remark]
    );
  }
}

async function getSalaryWithItems(connOrPool, id) {
  const [rows] = await connOrPool.query('SELECT * FROM salary_records WHERE id = ? LIMIT 1', [id]);
  const salary = rows[0];
  if (!salary) return null;
  const [items] = await connOrPool.query('SELECT * FROM salary_items WHERE salary_record_id = ? ORDER BY id', [id]);
  return { ...salary, items };
}

router.get('/dashboard', adminOnly, async (req, res) => {
  const now = new Date();
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const [[workerCount]] = await pool.query("SELECT COUNT(*) AS count FROM workers WHERE status = 'active'");
  const [[monthCount]] = await pool.query('SELECT COUNT(*) AS count FROM salary_records WHERE salary_month = ?', [month]);
  const [[totals]] = await pool.query(
    `SELECT
      SUM(status='draft') AS draft_count,
      SUM(status='published') AS published_count,
      SUM(status='feedback') AS feedback_count,
      SUM(status='paid') AS paid_count,
      COALESCE(SUM(CASE WHEN salary_month = ? THEN net_amount ELSE 0 END),0) AS current_month_total_net_amount
     FROM salary_records`,
    [month]
  );
  const [feedbacks] = await pool.query(
    `SELECT id,salary_month,worker_name,net_amount,worker_feedback,feedback_at,status
     FROM salary_records WHERE status = 'feedback' ORDER BY feedback_at DESC LIMIT 8`
  );
  const [recent] = await pool.query(
    `SELECT id,salary_month,worker_name,net_amount,status,published_at
     FROM salary_records WHERE published_at IS NOT NULL ORDER BY published_at DESC LIMIT 8`
  );
  ok(res, {
    worker_count: workerCount.count,
    current_month_salary_count: monthCount.count,
    draft_count: Number(totals.draft_count || 0),
    published_count: Number(totals.published_count || 0),
    feedback_count: Number(totals.feedback_count || 0),
    paid_count: Number(totals.paid_count || 0),
    current_month_total_net_amount: Number(totals.current_month_total_net_amount || 0),
    feedbacks,
    recent
  });
});

function buildSalaryStatisticWhere(query, alias = 's') {
  const where = [];
  const params = [];
  const startMonth = normalizeMonth(query.start_month);
  const endMonth = normalizeMonth(query.end_month);
  const workerIds = String(query.worker_ids || '')
    .split(',')
    .map((id) => Number(id))
    .filter((id) => Number.isInteger(id) && id > 0);
  const statuses = String(query.statuses || query.status || '')
    .split(',')
    .map((status) => status.trim())
    .filter(Boolean);
  if (startMonth) {
    where.push(`${alias}.salary_month >= ?`);
    params.push(startMonth);
  }
  if (endMonth) {
    where.push(`${alias}.salary_month <= ?`);
    params.push(endMonth);
  }
  if (workerIds.length) {
    where.push(`${alias}.worker_id IN (${workerIds.map(() => '?').join(',')})`);
    params.push(...workerIds);
  }
  if (statuses.length && !statuses.includes('all')) {
    where.push(`${alias}.status IN (${statuses.map(() => '?').join(',')})`);
    params.push(...statuses);
  } else {
    where.push(`${alias}.status <> 'revoked'`);
  }
  return {
    sql: where.length ? `WHERE ${where.join(' AND ')}` : '',
    params
  };
}

router.get('/salary-statistics', adminOnly, async (req, res) => {
  const where = buildSalaryStatisticWhere(req.query);
  const itemWhere = buildSalaryStatisticWhere(req.query, 'sr');

  const [[summary]] = await pool.query(
    `SELECT
       COUNT(*) AS record_count,
       COUNT(DISTINCT worker_id) AS worker_count,
       COALESCE(SUM(base_salary),0) AS base_salary_total,
       COALESCE(SUM(service_commission),0) AS service_commission_total,
       COALESCE(SUM(reward_amount),0) AS reward_total,
       COALESCE(SUM(deduction_amount),0) AS deduction_total,
       COALESCE(SUM(social_security_amount),0) AS personal_social_total,
       COALESCE(SUM(company_social_security_amount),0) AS company_social_total,
       COALESCE(SUM(other_deduction_amount),0) AS other_deduction_total,
       COALESCE(SUM(gross_amount),0) AS gross_total,
       COALESCE(SUM(net_amount),0) AS net_total,
       COALESCE(SUM(gross_amount + company_social_security_amount),0) AS company_cost_total
     FROM salary_records s ${where.sql}`,
    where.params
  );

  const [monthly] = await pool.query(
    `SELECT
       salary_month,
       COUNT(*) AS record_count,
       COUNT(DISTINCT worker_id) AS worker_count,
       COALESCE(SUM(gross_amount),0) AS gross_total,
       COALESCE(SUM(net_amount),0) AS net_total,
       COALESCE(SUM(company_social_security_amount),0) AS company_social_total,
       COALESCE(SUM(gross_amount + company_social_security_amount),0) AS company_cost_total
     FROM salary_records s ${where.sql}
     GROUP BY salary_month
     ORDER BY salary_month DESC`,
    where.params
  );

  const [workers] = await pool.query(
    `SELECT
       worker_id,
       worker_name,
       COUNT(*) AS record_count,
       COALESCE(SUM(gross_amount),0) AS gross_total,
       COALESCE(SUM(net_amount),0) AS net_total,
       COALESCE(SUM(company_social_security_amount),0) AS company_social_total,
       COALESCE(SUM(gross_amount + company_social_security_amount),0) AS company_cost_total
     FROM salary_records s ${where.sql}
     GROUP BY worker_id, worker_name
     ORDER BY net_total DESC, worker_id DESC`,
    where.params
  );

  const fixedItemParams = [
    ...where.params,
    ...where.params,
    ...where.params,
    ...where.params,
    ...where.params,
    ...where.params,
    ...where.params
  ];
  const [fixedItems] = await pool.query(
    `SELECT category,item_name,COALESCE(SUM(amount),0) AS amount
     FROM (
       SELECT 'income' AS category, '基本工资' AS item_name, base_salary AS amount FROM salary_records s ${where.sql}
       UNION ALL
       SELECT 'income' AS category, '长者服务绩效提成' AS item_name, service_commission AS amount FROM salary_records s ${where.sql}
       UNION ALL
       SELECT 'income' AS category, '奖励金额' AS item_name, reward_amount AS amount FROM salary_records s ${where.sql}
       UNION ALL
       SELECT 'deduction' AS category, '扣款金额' AS item_name, deduction_amount AS amount FROM salary_records s ${where.sql}
       UNION ALL
       SELECT 'deduction' AS category, '五险一金个人缴纳' AS item_name, social_security_amount AS amount FROM salary_records s ${where.sql}
       UNION ALL
       SELECT 'company' AS category, '五险一金公司缴纳' AS item_name, company_social_security_amount AS amount FROM salary_records s ${where.sql}
       UNION ALL
       SELECT 'deduction' AS category, '其他扣款' AS item_name, other_deduction_amount AS amount FROM salary_records s ${where.sql}
     ) t
     GROUP BY category,item_name
     HAVING amount <> 0
     ORDER BY FIELD(category, 'income', 'company', 'deduction'), amount DESC`,
    fixedItemParams
  );

  const [customItems] = await pool.query(
    `SELECT
       si.item_type AS category,
       si.item_name,
       COALESCE(SUM(si.amount),0) AS amount
     FROM salary_items si
     INNER JOIN salary_records sr ON sr.id = si.salary_record_id
     ${itemWhere.sql}
     GROUP BY si.item_type, si.item_name
     HAVING amount <> 0
     ORDER BY FIELD(si.item_type, 'income', 'deduction'), amount DESC`,
    itemWhere.params
  );

  ok(res, {
    summary,
    monthly,
    workers,
    items: [...fixedItems, ...customItems]
  });
});

router.get('/workers', adminOnly, async (req, res) => {
  const { keyword, status } = req.query;
  const where = [];
  const params = [];
  if (keyword) {
    where.push('(w.name LIKE ? OR w.phone LIKE ?)');
    params.push(`%${keyword}%`, `%${keyword}%`);
  }
  if (status) {
    where.push('w.status = ?');
    params.push(status);
  }
  const [rows] = await pool.query(
    `SELECT w.* FROM workers w ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY w.id DESC`,
    params
  );
  ok(res, rows);
});

router.post('/workers', adminOnly, async (req, res) => {
  const { name, phone } = req.body;
  const password = '123456';
  if (!name || !phone) return fail(res, '姓名和手机号不能为空');
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const passwordHash = await bcrypt.hash(password, 10);
    const [userResult] = await conn.query(
      `INSERT INTO users (name, phone, password_hash, role, status) VALUES (?, ?, ?, 'worker', 'active')`,
      [name, phone, passwordHash]
    );
    const [workerResult] = await conn.query(
      `INSERT INTO workers
       (user_id,name,phone,gender,age,id_card,entry_date,job_type,base_salary,status,remark)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userResult.insertId,
        name,
        phone,
        '',
        null,
        '',
        null,
        req.body.job_type || '护工',
        req.body.base_salary || 0,
        'active',
        req.body.remark || ''
      ]
    );
    await conn.commit();
    ok(res, { id: workerResult.insertId });
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') return fail(res, '手机号已存在');
    throw err;
  } finally {
    conn.release();
  }
});

router.put('/workers/:id', adminOnly, async (req, res) => {
  const id = req.params.id;
  const { name, phone, job_type, base_salary, remark } = req.body;
  if (!name || !phone) return fail(res, '姓名和手机号不能为空');
  const [rows] = await pool.query('SELECT * FROM workers WHERE id = ? LIMIT 1', [id]);
  const worker = rows[0];
  if (!worker) return fail(res, '护工不存在', 404);
  try {
    await pool.query(
      `UPDATE workers SET name=?, phone=?, job_type=?, base_salary=?, remark=? WHERE id=?`,
      [name, phone, job_type || '护工', base_salary || 0, remark || '', id]
    );
    await pool.query('UPDATE users SET name=?, phone=? WHERE id=?', [name, phone, worker.user_id]);
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return fail(res, '手机号已存在');
    throw err;
  }
  ok(res);
});

router.post('/workers/:id/disable', adminOnly, async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM workers WHERE id = ? LIMIT 1', [req.params.id]);
  const worker = rows[0];
  if (!worker) return fail(res, '护工不存在', 404);
  await pool.query("UPDATE workers SET status='disabled' WHERE id=?", [worker.id]);
  await pool.query("UPDATE users SET status='disabled' WHERE id=?", [worker.user_id]);
  ok(res);
});

router.post('/workers/:id/reset-password', adminOnly, async (req, res) => {
  const password = req.body.password || '123456';
  const [rows] = await pool.query('SELECT * FROM workers WHERE id = ? LIMIT 1', [req.params.id]);
  const worker = rows[0];
  if (!worker) return fail(res, '护工不存在', 404);
  const hash = await bcrypt.hash(password, 10);
  await pool.query('UPDATE users SET password_hash=? WHERE id=?', [hash, worker.user_id]);
  ok(res, { password });
});

router.get('/salaries', adminOnly, async (req, res) => {
  const { salary_month, worker_id, status, keyword } = req.query;
  const where = [];
  const params = [];
  if (salary_month) { where.push('s.salary_month = ?'); params.push(salary_month); }
  if (worker_id) { where.push('s.worker_id = ?'); params.push(worker_id); }
  if (status) { where.push('s.status = ?'); params.push(status); }
  if (keyword) {
    where.push('(s.worker_name LIKE ? OR w.phone LIKE ?)');
    params.push(`%${keyword}%`, `%${keyword}%`);
  }
  const [rows] = await pool.query(
    `SELECT s.id,s.salary_month,s.worker_id,s.worker_name,s.base_salary,s.service_count,
      s.service_hours,s.service_commission,s.performance_score,s.performance_bonus,
      s.reward_amount,s.deduction_amount,s.gross_amount,s.net_amount,s.status,
      s.worker_feedback,s.published_at,s.confirmed_at,s.paid_at
     FROM salary_records s LEFT JOIN workers w ON w.id=s.worker_id
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY s.salary_month DESC,s.id DESC`,
    params
  );
  ok(res, rows);
});

router.post('/salaries', adminOnly, async (req, res) => {
  if (!req.body.salary_month || !req.body.worker_id) return fail(res, '薪资月份和护工不能为空');
  const [workers] = await pool.query('SELECT * FROM workers WHERE id=? LIMIT 1', [req.body.worker_id]);
  const worker = workers[0];
  if (!worker) return fail(res, '护工不存在');
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const data = pickSalaryBody(req.body);
    data.worker_id = worker.id;
    const items = normalizeItems(req.body.items);
    const id = await createSalaryDraft(conn, req.user, worker, data, items, '创建薪资草稿');
    await conn.commit();
    ok(res, { id });
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') return fail(res, '同一护工同一月份薪资已存在');
    throw err;
  } finally {
    conn.release();
  }
});

router.post('/salaries/import-excel', adminOnly, upload.single('file'), async (req, res) => {
  if (!req.file) return fail(res, '请上传Excel文件');

  const workbook = XLSX.read(req.file.buffer, { type: 'buffer', cellDates: true });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: '', raw: false });
  if (!rows.length) return fail(res, 'Excel中没有可导入的数据');

  const result = {
    total: rows.length,
    success: 0,
    failed: 0,
    details: []
  };

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const line = index + 2;
    const phone = String(cell(row, ['手机号', '护工手机号', 'phone'])).trim();
    const salaryData = excelRowToSalary(row);

    if (!phone || !salaryData.salary_month) {
      result.failed += 1;
      result.details.push({ line, status: '失败', reason: '手机号和薪资月份不能为空' });
      continue;
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [workers] = await conn.query("SELECT * FROM workers WHERE phone=? AND status='active' LIMIT 1", [phone]);
      const worker = workers[0];
      if (!worker) throw new Error('未找到在职护工');

      const [exists] = await conn.query(
        'SELECT id FROM salary_records WHERE salary_month=? AND worker_id=? LIMIT 1',
        [salaryData.salary_month, worker.id]
      );
      if (exists[0]) throw new Error('该护工该月份薪资已存在');

      const id = await createSalaryDraft(conn, req.user, worker, salaryData, [], `Excel批量导入，第${line}行`);
      await conn.commit();
      result.success += 1;
      result.details.push({ line, status: '成功', worker_name: worker.name, salary_month: salaryData.salary_month, id });
    } catch (err) {
      await conn.rollback();
      result.failed += 1;
      result.details.push({ line, status: '失败', phone, salary_month: salaryData.salary_month, reason: err.message });
    } finally {
      conn.release();
    }
  }

  ok(res, result);
});

router.get('/salaries/:id', adminOnly, async (req, res) => {
  const salary = await getSalaryWithItems(pool, req.params.id);
  if (!salary) return fail(res, '薪资不存在', 404);
  const [logs] = await pool.query('SELECT * FROM salary_logs WHERE salary_record_id=? ORDER BY id DESC', [req.params.id]);
  ok(res, { ...salary, logs });
});

router.put('/salaries/:id', adminOnly, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const before = await getSalaryWithItems(conn, req.params.id);
    if (!before) return fail(res, '薪资不存在', 404);
    if (before.status === 'paid') return fail(res, '已发放薪资不允许编辑金额');
    const data = { ...before, ...pickSalaryBody(req.body) };
    const items = normalizeItems(req.body.items);
    const amount = calculateSalary(data, items);
    await conn.query(
      `UPDATE salary_records SET base_salary=?,attendance_days=?,leave_days=?,absent_days=?,overtime_hours=?,overtime_dates=?,
       service_count=?,service_hours=?,service_commission=?,performance_score=?,performance_bonus=?,
       reward_amount=?,reward_reason=?,deduction_amount=?,deduction_reason=?,social_security_amount=?,company_social_security_amount=?,
       other_deduction_amount=?,gross_amount=?,net_amount=?,remark=?,updated_by=? WHERE id=?`,
      [
        data.base_salary || 0, data.attendance_days || 0, data.leave_days || 0, data.absent_days || 0,
        data.overtime_hours || 0, data.overtime_dates || '', data.service_count || 0, data.service_hours || 0,
        data.service_commission || 0, data.performance_score || 0, data.performance_bonus || 0,
        data.reward_amount || 0, data.reward_reason || '', data.deduction_amount || 0,
        data.deduction_reason || '', data.social_security_amount || 0, data.company_social_security_amount || 0, data.other_deduction_amount || 0,
        amount.gross_amount, amount.net_amount, data.remark || '', req.user.id, req.params.id
      ]
    );
    await replaceItems(conn, req.params.id, items);
    const after = await getSalaryWithItems(conn, req.params.id);
    await writeSalaryLog(conn, req.params.id, req.user, 'update', before, after, '修改薪资');
    await conn.commit();
    ok(res);
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
});

async function updateSalaryStatus(req, res, nextStatus, action, allowed, extra = {}) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const before = await getSalaryWithItems(conn, req.params.id);
    if (!before) return fail(res, '薪资不存在', 404);
    if (!allowed.includes(before.status)) return fail(res, '当前状态不允许该操作');
    await conn.query(
      `UPDATE salary_records SET status=?, updated_by=?, ${extra.sql} WHERE id=?`,
      [nextStatus, req.user.id, ...extra.params, req.params.id]
    );
    const after = await getSalaryWithItems(conn, req.params.id);
    await writeSalaryLog(conn, req.params.id, req.user, action, before, after, extra.remark || '');
    await conn.commit();
    ok(res);
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

router.post('/salaries/:id/publish', adminOnly, (req, res) => {
  updateSalaryStatus(req, res, 'published', 'publish', ['draft', 'feedback', 'revoked', 'published'], {
    sql: 'published_at=NOW(), revoked_at=NULL',
    params: [],
    remark: '发布薪资'
  });
});

router.post('/salaries/:id/revoke', adminOnly, (req, res) => {
  updateSalaryStatus(req, res, 'revoked', 'revoke', ['published', 'feedback'], {
    sql: 'revoked_at=NOW()',
    params: [],
    remark: '撤回薪资'
  });
});

router.post('/salaries/:id/paid', adminOnly, (req, res) => {
  updateSalaryStatus(req, res, 'paid', 'paid', ['published', 'confirmed'], {
    sql: 'paid_at=NOW()',
    params: [],
    remark: '标记已发放'
  });
});

router.post('/salaries/:id/reply-feedback', adminOnly, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const before = await getSalaryWithItems(conn, req.params.id);
    if (!before) return fail(res, '薪资不存在', 404);
    await conn.query(
      `UPDATE salary_records SET feedback_reply=?, status='published', published_at=NOW(), updated_by=? WHERE id=?`,
      [req.body.feedback_reply || '', req.user.id, req.params.id]
    );
    const after = await getSalaryWithItems(conn, req.params.id);
    await writeSalaryLog(conn, req.params.id, req.user, 'reply_feedback', before, after, '回复反馈并重新发布');
    await conn.commit();
    ok(res);
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
});

router.delete('/salaries/:id', adminOnly, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const salary = await getSalaryWithItems(conn, req.params.id);
    if (!salary) {
      await conn.rollback();
      return fail(res, '薪资不存在', 404);
    }
    await writeSalaryLog(conn, req.params.id, req.user, 'delete', salary, null, '删除薪资记录');
    await conn.query('DELETE FROM salary_items WHERE salary_record_id=?', [req.params.id]);
    await conn.query('DELETE FROM salary_records WHERE id=?', [req.params.id]);
    await conn.commit();
    ok(res);
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
});

router.get('/salary-logs', adminOnly, async (req, res) => {
  const { salary_record_id, operator_id, action, start_date, end_date } = req.query;
  const where = [];
  const params = [];
  if (salary_record_id) { where.push('l.salary_record_id=?'); params.push(salary_record_id); }
  if (operator_id) { where.push('l.operator_id=?'); params.push(operator_id); }
  if (action) { where.push('l.action=?'); params.push(action); }
  if (start_date) { where.push('l.created_at>=?'); params.push(start_date); }
  if (end_date) { where.push('l.created_at<=?'); params.push(`${end_date} 23:59:59`); }
  const [rows] = await pool.query(
    `SELECT l.*, s.salary_month, s.worker_name FROM salary_logs l
     LEFT JOIN salary_records s ON s.id=l.salary_record_id
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY l.id DESC LIMIT 300`,
    params
  );
  ok(res, rows);
});

module.exports = router;

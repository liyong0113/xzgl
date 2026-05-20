const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const auth = require('../middleware/auth');
const { ok, fail } = require('../utils/response');
const { writeSalaryLog } = require('../utils/log');

const router = express.Router();
const workerOnly = auth('worker');
const visibleStatuses = ['published', 'confirmed', 'feedback', 'paid'];

async function getCurrentWorker(userId) {
  const [rows] = await pool.query('SELECT * FROM workers WHERE user_id=? LIMIT 1', [userId]);
  return rows[0];
}

async function getOwnedSalary(salaryId, workerId) {
  const [rows] = await pool.query(
    `SELECT * FROM salary_records
     WHERE id=? AND worker_id=? AND status IN ('published','confirmed','feedback','paid')
     LIMIT 1`,
    [salaryId, workerId]
  );
  return rows[0];
}

router.get('/me', workerOnly, async (req, res) => {
  const worker = await getCurrentWorker(req.user.id);
  if (!worker) return fail(res, '护工信息不存在', 404);
  ok(res, {
    name: worker.name,
    phone: worker.phone,
    gender: worker.gender,
    age: worker.age,
    job_type: worker.job_type,
    entry_date: worker.entry_date
  });
});

router.post('/change-password', workerOnly, async (req, res) => {
  const oldPassword = String(req.body.old_password || '');
  const newPassword = String(req.body.new_password || '');
  if (!oldPassword || !newPassword) return fail(res, '原密码和新密码不能为空');
  if (newPassword.length < 6) return fail(res, '新密码至少6位');

  const [rows] = await pool.query('SELECT id,password_hash FROM users WHERE id=? LIMIT 1', [req.user.id]);
  const user = rows[0];
  if (!user) return fail(res, '账号不存在', 404);
  const matched = await bcrypt.compare(oldPassword, user.password_hash);
  if (!matched) return fail(res, '原密码错误');
  const hash = await bcrypt.hash(newPassword, 10);
  await pool.query('UPDATE users SET password_hash=? WHERE id=?', [hash, req.user.id]);
  ok(res);
});

router.get('/my-salaries', workerOnly, async (req, res) => {
  const worker = await getCurrentWorker(req.user.id);
  if (!worker) return fail(res, '护工信息不存在', 404);
  const [rows] = await pool.query(
    `SELECT id,salary_month,worker_name,net_amount,gross_amount,status,published_at,confirmed_at,feedback_at,paid_at
     FROM salary_records
     WHERE worker_id=? AND status IN ('published','confirmed','feedback','paid')
     ORDER BY salary_month DESC,id DESC`,
    [worker.id]
  );
  ok(res, rows);
});

router.get('/my-salaries/:id', workerOnly, async (req, res) => {
  const worker = await getCurrentWorker(req.user.id);
  if (!worker) return fail(res, '护工信息不存在', 404);
  const salary = await getOwnedSalary(req.params.id, worker.id);
  if (!salary) return fail(res, '无权限或薪资不存在', 403);
  const [items] = await pool.query(
    'SELECT id,item_type,item_name,amount,remark FROM salary_items WHERE salary_record_id=? ORDER BY id',
    [salary.id]
  );
  ok(res, { ...salary, items });
});

router.post('/my-salaries/:id/confirm', workerOnly, async (req, res) => {
  const worker = await getCurrentWorker(req.user.id);
  if (!worker) return fail(res, '护工信息不存在', 404);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query(
      `SELECT * FROM salary_records
       WHERE id=? AND worker_id=? AND status IN ('published','confirmed','feedback','paid')
       LIMIT 1`,
      [req.params.id, worker.id]
    );
    const before = rows[0];
    if (!before) return fail(res, '无权限或薪资不存在', 403);
    if (before.status !== 'published') return fail(res, '当前状态不能确认');
    await conn.query(
      `UPDATE salary_records SET status='confirmed', confirmed_at=NOW() WHERE id=?`,
      [before.id]
    );
    const [afterRows] = await conn.query('SELECT * FROM salary_records WHERE id=?', [before.id]);
    await writeSalaryLog(conn, before.id, req.user, 'confirm', before, afterRows[0], '护工确认薪资');
    await conn.commit();
    ok(res);
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
});

router.post('/my-salaries/:id/feedback', workerOnly, async (req, res) => {
  const feedback = String(req.body.feedback || '').trim();
  if (!feedback) return fail(res, '请填写疑问内容');
  const worker = await getCurrentWorker(req.user.id);
  if (!worker) return fail(res, '护工信息不存在', 404);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query(
      `SELECT * FROM salary_records
       WHERE id=? AND worker_id=? AND status IN ('published','confirmed','feedback','paid')
       LIMIT 1`,
      [req.params.id, worker.id]
    );
    const before = rows[0];
    if (!before) return fail(res, '无权限或薪资不存在', 403);
    if (before.status !== 'published') return fail(res, '当前状态不能提交疑问');
    await conn.query(
      `UPDATE salary_records SET status='feedback', worker_feedback=?, feedback_at=NOW() WHERE id=?`,
      [feedback, before.id]
    );
    const [afterRows] = await conn.query('SELECT * FROM salary_records WHERE id=?', [before.id]);
    await writeSalaryLog(conn, before.id, req.user, 'feedback', before, afterRows[0], '护工提交薪资疑问');
    await conn.commit();
    ok(res);
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
});

module.exports = router;

const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { ok, fail } = require('../utils/response');

const router = express.Router();

router.post('/login', async (req, res) => {
  try {
    const { phone, password } = req.body;
    if (!phone || !password) return fail(res, '手机号和密码不能为空');

    const [rows] = await pool.query(
      'SELECT id,name,phone,password_hash,role,status FROM users WHERE phone = ? LIMIT 1',
      [phone]
    );
    const user = rows[0];
    if (!user) return fail(res, '手机号或密码错误');
    if (user.status !== 'active') return fail(res, '账号已停用');

    const matched = await bcrypt.compare(password, user.password_hash);
    if (!matched) return fail(res, '手机号或密码错误');

    await pool.query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [user.id]);
    const token = jwt.sign(
      { id: user.id, role: user.role },
      process.env.JWT_SECRET || 'dev_secret',
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    ok(res, {
      token,
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        role: user.role
      }
    });
  } catch (err) {
    console.error('login failed:', err);
    if (err.code === 'ER_NO_SUCH_TABLE') return fail(res, '数据库表未创建，请先执行 backend/sql/schema.sql', 500);
    if (err.code === 'ER_BAD_DB_ERROR') return fail(res, '数据库不存在，请先执行建库 SQL', 500);
    if (err.code === 'ECONNREFUSED') return fail(res, 'MySQL 未启动或连接失败', 500);
    if (err.code === 'ER_ACCESS_DENIED_ERROR') return fail(res, 'MySQL 用户名或密码错误，请检查 backend/.env', 500);
    fail(res, err.message || '登录失败', 500);
  }
});

module.exports = router;

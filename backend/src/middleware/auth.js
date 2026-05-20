const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { fail } = require('../utils/response');

function auth(requiredRole) {
  return async (req, res, next) => {
    try {
      const header = req.headers.authorization || '';
      const token = header.startsWith('Bearer ') ? header.slice(7) : '';
      if (!token) return fail(res, '未登录', 401);

      const payload = jwt.verify(token, process.env.JWT_SECRET || 'dev_secret');
      const [rows] = await pool.query(
        'SELECT id,name,phone,role,status FROM users WHERE id = ? LIMIT 1',
        [payload.id]
      );
      const user = rows[0];
      if (!user || user.status !== 'active') return fail(res, '账号不可用', 401);
      if (requiredRole && user.role !== requiredRole) return fail(res, '无权限', 403);
      req.user = user;
      next();
    } catch (err) {
      return fail(res, '登录已过期，请重新登录', 401);
    }
  };
}

module.exports = auth;

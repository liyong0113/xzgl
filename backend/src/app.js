const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config({
  path: path.resolve(__dirname, '../.env'),
  override: true
});

const authRoutes = require('./routes/auth');
const adminRoutes = require('./routes/admin');
const wxRoutes = require('./routes/wx');
const { fail } = require('./utils/response');

const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (req, res) => res.json({ code: 0, message: 'success', data: { status: 'ok' } }));
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/wx', wxRoutes);
app.use('/api/worker', wxRoutes);

app.use((req, res) => fail(res, '接口不存在', 404));
app.use((err, req, res, next) => {
  console.error(err);
  fail(res, err.message || '服务器错误', 500);
});

const port = Number(process.env.PORT || 3010);
const host = process.env.HOST || '127.0.0.1';
app.listen(port, host, () => {
  console.log(`Runmin salary backend listening on http://${host}:${port}`);
});

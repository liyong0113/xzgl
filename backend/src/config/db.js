const mysql = require('mysql2/promise');
const path = require('path');

require('dotenv').config({
  path: path.resolve(__dirname, '../../.env'),
  override: true
});

const baseConfig = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'runmin_salary',
  waitForConnections: true,
  connectionLimit: 10,
  namedPlaceholders: true,
  decimalNumbers: true,
  timezone: '+08:00'
};

if (process.env.DB_SOCKET) {
  delete baseConfig.host;
  delete baseConfig.port;
  baseConfig.socketPath = process.env.DB_SOCKET;
}

const pool = mysql.createPool(baseConfig);

module.exports = pool;

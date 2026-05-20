# 腾讯云 Ubuntu 部署与避坑说明

当前服务器同时运行两个业务系统：

- 居家上门系统：保留原来的目录、端口、PM2 名称和 Nginx 配置，不要改动。
- 润民薪资系统：单独部署到 `/var/www/runmin-salary`，后端只监听 `127.0.0.1:3010`。

下面示例公网 IP 使用 `1.14.95.169`。以后 IP 变更时，只改 Nginx `server_name` 和访问地址即可，后端端口不用改。

## 固定规划

| 项目 | 值 |
| --- | --- |
| 薪资项目目录 | `/var/www/runmin-salary` |
| 薪资后端端口 | `127.0.0.1:3010` |
| 薪资 PM2 名称 | `runmin-salary-api` |
| 薪资 API 前缀 | `/runmin-api/` |
| 后台管理地址 | `http://1.14.95.169/runmin-admin/login` |
| 员工 H5 地址 | `http://1.14.95.169/runmin-worker/login` |

## 本地增量上传

上传命令必须在 Mac 本地执行，不是在服务器执行。

```bash
rsync -av \
  --exclude node_modules \
  --exclude dist \
  --exclude .git \
  --exclude .DS_Store \
  --exclude backend/.env \
  --exclude admin-web/.env \
  --exclude worker-h5/.env \
  "/Users/soul/Documents/New project 3/" \
  ubuntu@1.14.95.169:/var/www/runmin-salary/
```

关键：不要上传 `node_modules`、`dist`、`.env`。服务器上的 `.env` 是生产环境配置，本地上传不能覆盖它。

## 数据库

建议薪资系统使用独立数据库和独立 MySQL 用户，避免和居家系统混用：

```sql
CREATE DATABASE IF NOT EXISTS runmin_salary DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'runmin_salary'@'127.0.0.1' IDENTIFIED BY '请换成强密码';
GRANT ALL PRIVILEGES ON runmin_salary.* TO 'runmin_salary'@'127.0.0.1';
FLUSH PRIVILEGES;
```

导入或升级表结构时，注意加 `-h127.0.0.1`：

```bash
cd /var/www/runmin-salary
mysql -h127.0.0.1 -urunmin_salary -p runmin_salary < backend/sql/schema.sql
mysql -h127.0.0.1 -urunmin_salary -p runmin_salary < backend/sql/2026-05-10-attendance-service-update.sql
mysql -h127.0.0.1 -urunmin_salary -p runmin_salary < backend/sql/2026-05-11-social-security-fields.sql
```

## 后端配置

服务器文件 `/var/www/runmin-salary/backend/.env` 应保持如下结构：

```env
PORT=3010
HOST=127.0.0.1
DB_HOST=127.0.0.1
DB_PORT=3306
DB_SOCKET=
DB_USER=runmin_salary
DB_PASSWORD=你的数据库密码
DB_NAME=runmin_salary
JWT_SECRET=请换成一串很长的随机字符
JWT_EXPIRES_IN=7d
```

启动或更新后端：

```bash
cd /var/www/runmin-salary/backend
npm install --omit=dev
pm2 start ecosystem.config.cjs --only runmin-salary-api --update-env
pm2 save
```

如果已经存在，则使用：

```bash
pm2 restart runmin-salary-api --update-env
```

检查：

```bash
pm2 list
curl http://127.0.0.1:3010/api/health
```

## 前端构建

后台管理：

```bash
cd /var/www/runmin-salary/admin-web
npm install
VITE_BASE=/runmin-admin/ VITE_API_BASE=/runmin-api npm run build
```

员工 H5：

```bash
cd /var/www/runmin-salary/worker-h5
npm install
VITE_BASE=/runmin-worker/ VITE_API_BASE=/runmin-api npm run build
```

## Nginx

只在现有站点的 `server {}` 中追加薪资系统 location，不要覆盖居家系统配置。

```nginx
location ^~ /runmin-api/ {
    proxy_pass http://127.0.0.1:3010/api/;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}

location ^~ /runmin-admin/assets/ {
    alias /var/www/runmin-salary/admin-web/dist/assets/;
    try_files $uri =404;
}

location ^~ /runmin-admin/ {
    alias /var/www/runmin-salary/admin-web/dist/;
    try_files $uri $uri/ /runmin-admin/index.html;
}

location ^~ /runmin-worker/assets/ {
    alias /var/www/runmin-salary/worker-h5/dist/assets/;
    try_files $uri =404;
}

location ^~ /runmin-worker/ {
    alias /var/www/runmin-salary/worker-h5/dist/;
    try_files $uri $uri/ /runmin-worker/index.html;
}
```

重载：

```bash
sudo nginx -t
sudo systemctl reload nginx
```

检查代理：

```bash
curl http://1.14.95.169/runmin-api/health
```

检查静态资源类型，JS 不应该返回 `text/html`：

```bash
curl -I http://1.14.95.169/runmin-admin/assets/实际文件名.js
curl -I http://1.14.95.169/runmin-worker/assets/实际文件名.js
```

## 更新功能后的固定顺序

每次本地改完功能，按这个顺序做：

1. 本地执行 `rsync`，排除 `.env/node_modules/dist`。
2. 如果有 `backend/sql/*.sql` 新迁移，先执行迁移。
3. 后端有改动：`npm install --omit=dev`，然后 `pm2 restart runmin-salary-api --update-env`。
4. 后台有改动：重新构建 `admin-web`。
5. 员工 H5 有改动：重新构建 `worker-h5`。
6. `sudo nginx -t && sudo systemctl reload nginx`。
7. 先测 `/runmin-api/health`，再打开前端页面。

本系统已有“薪资统计”菜单。统计接口为 `/runmin-api/admin/salary-statistics`，只需要正常更新后端并重新构建后台前端，不需要额外端口或新的 Nginx 路径。

## 常见问题判断

`502 Bad Gateway`：

- Nginx 通了，但后端 `127.0.0.1:3010` 没通。
- 先查 `pm2 list` 和 `curl http://127.0.0.1:3010/api/health`。

页面空白：

- 多数是前端没有按 `/runmin-admin/` 或 `/runmin-worker/` 重新构建。
- 也可能是 Nginx assets 配置错误，导致 JS/CSS 返回了 `text/html`。

登录网络异常：

- 先查 `curl http://1.14.95.169/runmin-api/health`。
- 如果 API 正常，再看浏览器控制台具体接口。

保存草稿失败：

- 常见原因是数据库迁移没执行，后端日志会出现 `Unknown column ...`。
- 执行对应 `backend/sql/*.sql` 后重启后端。

## 默认账号

- 管理员：`13800000000 / 123456`
- 护工：`13900000001 / 123456`

上线后请修改管理员密码，并提醒员工首次登录后修改密码。

# 润民护工薪资绩效管理系统

这是独立的薪资绩效系统，包含后台 Web 管理端、护工 H5 查询端、Node.js 后端和 MySQL 数据库脚本。

## 目录结构

```text
backend/                 后端 Express REST API
  sql/schema.sql          建表 SQL
  sql/seed.sql            初始化说明
  src/seed.js             bcrypt 测试数据脚本
admin-web/                Vue3 + Vite + Element Plus 后台
worker-h5/                护工 H5 查询端
miniprogram/              原生微信小程序版本，已非主入口，可留作备用
docs/                     预留文档目录
```

## 本地运行

1. 创建数据库和表：

```bash
mysql -uroot -p < backend/sql/schema.sql
```

2. 后端配置：

```bash
cd backend
cp .env.example .env
npm install
npm run seed
npm run dev
```

3. 后台 Web：

```bash
cd admin-web
npm install
npm run dev
```

访问 `http://localhost:5173`。

4. 护工 H5：

```bash
cd worker-h5
npm install
npm run dev
```

访问 `http://localhost:5174`。

5. 微信小程序，备用：

使用微信开发者工具导入 `miniprogram` 目录。开发阶段请在详情中关闭“校验合法域名”，或把 `miniprogram/app.js` 的 `apiBase` 改成真实服务器地址。

## 测试账号

管理员后台：

- 手机号：`13800000000`
- 密码：`123456`

护工 H5：

- 王护理：`13900000001` / `123456`
- 李护理：`13900000002` / `123456`

## 核心安全规则

- 后台接口统一要求 `role=admin`。
- 护工端接口统一要求 `role=worker`。
- 护工薪资列表不接收 `worker_id`。
- 护工薪资详情、确认、反馈均从 JWT 得到当前用户，再通过 `workers.user_id` 找到当前护工，并校验 `salary_records.worker_id`。
- 护工端只返回 `published`、`confirmed`、`feedback`、`paid` 状态薪资。
- `draft` 和 `revoked` 对护工端不可见。
- 后端每次保存薪资都会重新计算 `gross_amount`（税前工资）和 `net_amount`（实发工资）。
- `paid` 状态不允许编辑金额。
- 创建、修改、发布、撤回、确认、反馈、回复反馈、标记发放均写入 `salary_logs`。
- 密码使用 bcrypt 加密，接口不返回 `password_hash`。

## 薪资计算

税前工资：

```text
base_salary
+ service_commission
+ reward_amount
+ salary_items 中 income 合计
```

实发工资：

```text
gross_amount
- deduction_amount
- social_security_amount（五险一金个人缴纳部分）
- other_deduction_amount
- salary_items 中 deduction 合计
```

`company_social_security_amount` 用于记录五险一金公司缴纳部分，只展示给员工了解公司承担金额，不从员工实发工资中扣减。

## 云服务器部署

生产环境建议按 [腾讯云 Ubuntu 部署与避坑说明](docs/tencent-cloud-deploy.md) 执行。薪资系统和居家上门系统在同一台服务器时，必须固定使用独立端口、独立 PM2 名称、独立 Nginx 路径：

- 薪资后端：`127.0.0.1:3010`
- PM2 名称：`runmin-salary-api`
- API 代理：`/runmin-api/`
- 后台路径：`/runmin-admin/`
- 员工 H5 路径：`/runmin-worker/`

后台包含“薪资统计”看板，可按月份范围和薪资状态统计：

- 每月薪资合计
- 每人累计薪资发放总额
- 每一项薪资内容合计
- 税前工资、实发工资、公司五险一金、公司总成本

后端：

```bash
cd backend
cp .env.production.example .env
npm install --omit=dev
npm run seed
npm install -g pm2
pm2 start ecosystem.config.cjs --only runmin-salary-api --update-env
pm2 save
```

后台 Web：

```bash
cd admin-web
npm install
VITE_BASE=/runmin-admin/ VITE_API_BASE=/runmin-api npm run build
```

员工 H5：

```bash
cd worker-h5
npm install
VITE_BASE=/runmin-worker/ VITE_API_BASE=/runmin-api npm run build
```

Nginx 只追加薪资系统路径，不覆盖现有居家系统配置：

```nginx
location ^~ /runmin-api/ {
  proxy_pass http://127.0.0.1:3010/api/;
}

location ^~ /runmin-admin/ {
  alias /var/www/runmin-salary/admin-web/dist/;
  try_files $uri $uri/ /runmin-admin/index.html;
}

location ^~ /runmin-worker/ {
  alias /var/www/runmin-salary/worker-h5/dist/;
  try_files $uri $uri/ /runmin-worker/index.html;
}
```

## 业务字段调整

- 出勤、请假、旷工、加班天数最小单位为 `0.5` 天。
- 加班按半天/天记录，并通过 `overtime_dates` 标注具体加班日期。
- 服务绩效第一版只录入“长者服务绩效提成”，金额保留 1 位小数。

已有数据库升级：

```bash
mysql -uroot -p < backend/sql/2026-05-10-attendance-service-update.sql
```

## 关键测试步骤

1. 管理员登录后台。
2. 在护工管理新增护工。
3. 在薪资管理给王护理创建 `2026-05` 薪资，保存为草稿。
4. 王护理登录护工 H5，此时看不到草稿薪资。
5. 管理员发布王护理 `2026-05` 薪资。
6. 王护理 H5 可以看到自己的薪资。
7. 王护理查看详情，点击确认无误。
8. 后台看到该薪资状态变为已确认。
9. 管理员标记该薪资已发放。
10. 王护理 H5 看到状态变为已发放。
11. 给李护理创建并发布薪资。
12. 王护理登录后不能看到李护理薪资。
13. 王护理手动访问李护理薪资详情 ID，应返回无权限。
14. 王护理在 published 状态薪资提交疑问，后台反馈处理可以看到。
15. 后台回复反馈后，护工 H5 详情页能看到回复。

## 接口概览

- `POST /api/auth/login`
- `GET/POST /api/admin/workers`
- `PUT /api/admin/workers/:id`
- `POST /api/admin/workers/:id/disable`
- `POST /api/admin/workers/:id/reset-password`
- `GET/POST /api/admin/salaries`
- `GET/PUT/DELETE /api/admin/salaries/:id`
- `POST /api/admin/salaries/:id/publish`
- `POST /api/admin/salaries/:id/revoke`
- `POST /api/admin/salaries/:id/paid`
- `POST /api/admin/salaries/:id/reply-feedback`
- `GET /api/admin/dashboard`
- `GET /api/admin/salary-logs`
- `GET /api/wx/me`
- `GET /api/wx/my-salaries`
- `GET /api/wx/my-salaries/:id`
- `POST /api/wx/my-salaries/:id/confirm`
- `POST /api/wx/my-salaries/:id/feedback`
- `GET /api/worker/me`
- `GET /api/worker/my-salaries`
- `GET /api/worker/my-salaries/:id`
- `POST /api/worker/my-salaries/:id/confirm`
- `POST /api/worker/my-salaries/:id/feedback`

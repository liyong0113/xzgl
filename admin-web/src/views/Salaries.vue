<template>
  <div class="page">
    <div class="toolbar">
      <el-input v-model="query.salary_month" placeholder="薪资月份 2026-05" style="width:160px" />
      <el-input v-model="query.keyword" placeholder="姓名/手机号" style="width:180px" clearable />
      <el-select v-model="query.status" placeholder="状态" clearable style="width:140px">
        <el-option v-for="(text,key) in statusText" :key="key" :label="text" :value="key" />
      </el-select>
      <el-button type="primary" @click="load">查询</el-button>
      <el-button type="success" @click="openForm()">新增薪资</el-button>
      <el-button @click="downloadTemplate">下载导入模板</el-button>
      <el-upload :show-file-list="false" :http-request="importExcel" accept=".xlsx,.xls,.csv">
        <el-button type="warning" :loading="importing">Excel批量导入</el-button>
      </el-upload>
    </div>
    <el-table :data="rows" border>
      <el-table-column prop="salary_month" label="月份" width="100" />
      <el-table-column prop="worker_name" label="护工" width="100" />
      <el-table-column prop="base_salary" label="基本工资" />
      <el-table-column label="长者服务绩效提成"><template #default="{row}">{{ Number(row.service_commission || 0).toFixed(1) }}</template></el-table-column>
      <el-table-column prop="gross_amount" label="税前工资" />
      <el-table-column prop="net_amount" label="实发工资" />
      <el-table-column prop="status" label="状态"><template #default="{row}">{{ statusText[row.status] }}</template></el-table-column>
      <el-table-column label="操作" width="390" fixed="right">
        <template #default="{row}">
          <el-button size="small" @click="view(row)">详情</el-button>
          <el-button size="small" @click="openForm(row)">编辑</el-button>
          <el-button size="small" type="success" @click="act(row,'publish')">发布</el-button>
          <el-button size="small" type="warning" @click="act(row,'paid')">发放</el-button>
          <el-button size="small" type="danger" @click="act(row,'revoke')">撤回</el-button>
          <el-button size="small" type="danger" plain @click="remove(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>
    <SalaryDialog v-model="visible" :salary="current" @saved="afterSave" />
    <el-drawer v-model="detailVisible" title="薪资详情与日志" size="52%">
      <pre class="detail">{{ detail }}</pre>
    </el-drawer>
    <el-dialog v-model="importVisible" title="导入结果" width="760px">
      <div class="import-summary">共 {{ importResult.total }} 行，成功 {{ importResult.success }} 行，失败 {{ importResult.failed }} 行</div>
      <el-table :data="importResult.details || []" border max-height="420">
        <el-table-column prop="line" label="行号" width="80" />
        <el-table-column prop="status" label="状态" width="90" />
        <el-table-column prop="worker_name" label="护工" width="120" />
        <el-table-column prop="phone" label="手机号" width="130" />
        <el-table-column prop="salary_month" label="月份" width="110" />
        <el-table-column prop="reason" label="说明" />
      </el-table>
      <template #footer><el-button type="primary" @click="importVisible=false">知道了</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import http from '../api/http';
import SalaryDialog from '../components/SalaryDialog.vue';
const statusText = { draft: '草稿', published: '已发布', confirmed: '已确认', feedback: '有疑问', paid: '已发放', revoked: '已撤回' };
const query = reactive({ salary_month: '', keyword: '', status: '' });
const rows = ref([]); const visible = ref(false); const current = ref(null); const detailVisible = ref(false); const detail = ref('');
const importing = ref(false); const importVisible = ref(false); const importResult = ref({ total: 0, success: 0, failed: 0, details: [] });
async function load() { rows.value = await http.get('/admin/salaries', { params: query }); }
function openForm(row) { current.value = row || null; visible.value = true; }
async function view(row) { const data = await http.get(`/admin/salaries/${row.id}`); detail.value = JSON.stringify(data, null, 2); detailVisible.value = true; }
async function act(row, action) { await ElMessageBox.confirm('确认执行该操作？'); await http.post(`/admin/salaries/${row.id}/${action}`); ElMessage.success('操作成功'); load(); }
async function remove(row) {
  await ElMessageBox.confirm(
    `确认删除 ${row.worker_name} ${row.salary_month} 的薪资记录？删除后员工端将不再显示，统计中也不会再计入。`,
    '删除薪资记录',
    { type: 'warning', confirmButtonText: '确认删除', cancelButtonText: '取消' }
  );
  await http.delete(`/admin/salaries/${row.id}`);
  ElMessage.success('已删除');
  load();
}
function afterSave() { visible.value = false; load(); }
function downloadTemplate() {
  const headers = [
    '薪资月份', '手机号', '基本工资', '出勤天数', '请假天数', '旷工天数', '加班天数', '加班日期',
    '长者服务绩效提成', '奖励金额', '奖励说明', '扣款金额', '扣款说明', '五险一金个人缴纳', '五险一金公司缴纳', '备注'
  ];
  const example = ['2026-05', '13900000001', '3000', '26.0', '0.0', '0.0', '0.5', '2026-05-03', '900.0', '150', '优秀服务', '60', '迟到', '320', '850', ''];
  const csv = `\uFEFF${headers.join(',')}\n${example.join(',')}\n`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = '薪资批量导入模板.csv';
  link.click();
  URL.revokeObjectURL(url);
}
async function importExcel(options) {
  importing.value = true;
  try {
    const form = new FormData();
    form.append('file', options.file);
    importResult.value = await http.post('/admin/salaries/import-excel', form, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    importVisible.value = true;
    ElMessage.success('导入完成');
    load();
  } finally {
    importing.value = false;
  }
}
onMounted(load);
</script>

<style scoped>
.detail { white-space: pre-wrap; font-size: 13px; }
.import-summary { margin-bottom: 12px; font-weight: 700; }
</style>

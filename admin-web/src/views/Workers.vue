<template>
  <div class="page">
    <div class="toolbar">
      <el-input v-model="query.keyword" placeholder="姓名/手机号" style="width:200px" clearable />
      <el-select v-model="query.status" placeholder="状态" clearable style="width:140px">
        <el-option label="在职" value="active" /><el-option label="停用" value="disabled" /><el-option label="离职" value="resigned" />
      </el-select>
      <el-button type="primary" @click="load">查询</el-button>
      <el-button type="success" @click="openForm()">新增护工</el-button>
    </div>
    <el-table :data="rows" border>
      <el-table-column prop="name" label="姓名" />
      <el-table-column prop="phone" label="手机号" />
      <el-table-column prop="job_type" label="岗位" />
      <el-table-column prop="base_salary" label="默认基本工资" />
      <el-table-column prop="status" label="状态" />
      <el-table-column label="操作" width="260">
        <template #default="{row}">
          <el-button size="small" @click="openForm(row)">编辑</el-button>
          <el-button size="small" @click="resetPwd(row)">重置密码</el-button>
          <el-button size="small" type="danger" @click="disable(row)">停用</el-button>
        </template>
      </el-table-column>
    </el-table>
    <el-dialog v-model="visible" :title="form.id ? '编辑护工' : '新增护工'" width="680px">
      <el-form :model="form" label-width="110px">
        <el-row :gutter="12">
          <el-col :span="12"><el-form-item label="姓名"><el-input v-model="form.name" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="手机号"><el-input v-model="form.phone" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="岗位类型"><el-input v-model="form.job_type" /></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="默认基本工资"><el-input-number v-model="form.base_salary" :min="0" /></el-form-item></el-col>
          <el-col :span="24"><el-form-item label="备注"><el-input v-model="form.remark" type="textarea" /></el-form-item></el-col>
        </el-row>
      </el-form>
      <template #footer><el-button @click="visible=false">取消</el-button><el-button type="primary" @click="save">保存</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import http from '../api/http';
const rows = ref([]);
const visible = ref(false);
const query = reactive({ keyword: '', status: '' });
const form = reactive({});
async function load() { rows.value = await http.get('/admin/workers', { params: query }); }
function editableWorker(row) {
  return {
    id: row?.id,
    name: row?.name || '',
    phone: row?.phone || '',
    job_type: row?.job_type || '护工',
    base_salary: row?.base_salary || 0,
    remark: row?.remark || ''
  };
}
function openForm(row) { Object.assign(form, editableWorker(row)); visible.value = true; }
async function save() {
  const payload = editableWorker(form);
  form.id ? await http.put(`/admin/workers/${form.id}`, payload) : await http.post('/admin/workers', payload);
  visible.value = false;
  ElMessage.success('已保存');
  load();
}
async function disable(row) { await ElMessageBox.confirm(`确认停用 ${row.name}？`); await http.post(`/admin/workers/${row.id}/disable`); ElMessage.success('已停用'); load(); }
async function resetPwd(row) { const data = await http.post(`/admin/workers/${row.id}/reset-password`, { password: '123456' }); ElMessage.success(`新密码：${data.password}`); }
onMounted(load);
</script>

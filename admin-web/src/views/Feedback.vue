<template>
  <div class="page">
    <el-table :data="rows" border>
      <el-table-column prop="salary_month" label="月份" />
      <el-table-column prop="worker_name" label="护工" />
      <el-table-column prop="net_amount" label="实发工资" />
      <el-table-column prop="worker_feedback" label="护工反馈" />
      <el-table-column prop="feedback_at" label="反馈时间" />
      <el-table-column prop="status" label="状态" />
      <el-table-column label="操作"><template #default="{row}"><el-button @click="open(row)">回复</el-button></template></el-table-column>
    </el-table>
    <el-dialog v-model="visible" title="回复反馈">
      <el-input v-model="reply" type="textarea" :rows="5" />
      <template #footer><el-button @click="visible=false">取消</el-button><el-button type="primary" @click="submit">保存回复并重新发布</el-button></template>
    </el-dialog>
  </div>
</template>
<script setup>
import { onMounted, ref } from 'vue';
import { ElMessage } from 'element-plus';
import http from '../api/http';
const rows = ref([]); const current = ref(null); const visible = ref(false); const reply = ref('');
async function load() { rows.value = await http.get('/admin/salaries', { params: { status: 'feedback' } }); }
function open(row) { current.value = row; reply.value = ''; visible.value = true; }
async function submit() { await http.post(`/admin/salaries/${current.value.id}/reply-feedback`, { feedback_reply: reply.value }); ElMessage.success('已回复'); visible.value = false; load(); }
onMounted(load);
</script>

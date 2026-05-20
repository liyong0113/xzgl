<template>
  <div class="page">
    <div class="toolbar"><el-input v-model="query.action" placeholder="操作类型" style="width:160px" /><el-button type="primary" @click="load">查询</el-button></div>
    <el-table :data="rows" border>
      <el-table-column prop="created_at" label="时间" width="180" />
      <el-table-column prop="operator_name" label="操作人" />
      <el-table-column prop="operator_role" label="角色" />
      <el-table-column prop="action" label="操作类型" />
      <el-table-column label="薪资记录"><template #default="{row}">{{ row.salary_month }} {{ row.worker_name }}</template></el-table-column>
      <el-table-column prop="remark" label="备注" />
    </el-table>
  </div>
</template>
<script setup>
import { onMounted, reactive, ref } from 'vue';
import http from '../api/http';
const rows = ref([]); const query = reactive({ action: '' });
async function load() { rows.value = await http.get('/admin/salary-logs', { params: query }); }
onMounted(load);
</script>

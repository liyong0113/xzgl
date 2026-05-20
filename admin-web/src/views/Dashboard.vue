<template>
  <div class="page">
    <h2>工作台</h2>
    <div class="summary-grid">
      <div v-for="item in cards" :key="item.label" class="summary-card">
        <span class="muted">{{ item.label }}</span>
        <strong>{{ item.value }}</strong>
      </div>
    </div>
    <el-row :gutter="16">
      <el-col :span="12">
        <el-card><template #header>待处理反馈</template>
          <el-table :data="data.feedbacks || []" height="320">
            <el-table-column prop="salary_month" label="月份" width="100" />
            <el-table-column prop="worker_name" label="护工" width="100" />
            <el-table-column prop="worker_feedback" label="反馈" />
          </el-table>
        </el-card>
      </el-col>
      <el-col :span="12">
        <el-card><template #header>最近发布薪资</template>
          <el-table :data="data.recent || []" height="320">
            <el-table-column prop="salary_month" label="月份" width="100" />
            <el-table-column prop="worker_name" label="护工" width="100" />
            <el-table-column prop="net_amount" label="实发工资" />
            <el-table-column prop="status" label="状态"><template #default="{row}">{{ statusText[row.status] }}</template></el-table-column>
          </el-table>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import http from '../api/http';

const data = ref({});
const statusText = { draft: '草稿', published: '已发布', confirmed: '已确认', feedback: '有疑问', paid: '已发放', revoked: '已撤回' };
const cards = computed(() => [
  { label: '护工总数', value: data.value.worker_count || 0 },
  { label: '本月薪资记录数', value: data.value.current_month_salary_count || 0 },
  { label: '草稿数量', value: data.value.draft_count || 0 },
  { label: '已发布数量', value: data.value.published_count || 0 },
  { label: '有疑问数量', value: data.value.feedback_count || 0 },
  { label: '已发放数量', value: data.value.paid_count || 0 },
  { label: '本月实发工资总额', value: `¥${Number(data.value.current_month_total_net_amount || 0).toFixed(2)}` }
]);
onMounted(async () => { data.value = await http.get('/admin/dashboard'); });
</script>

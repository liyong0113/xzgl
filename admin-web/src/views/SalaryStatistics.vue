<template>
  <div class="page statistics-page">
    <div class="toolbar">
      <el-input v-model="query.start_month" placeholder="开始月份 2026-01" style="width:160px" />
      <el-input v-model="query.end_month" placeholder="结束月份 2026-05" style="width:160px" />
      <el-select v-model="query.worker_ids" multiple filterable collapse-tags collapse-tags-tooltip placeholder="选择护理人员" style="width:260px">
        <el-option v-for="worker in workers" :key="worker.id" :label="`${worker.name} ${worker.phone}`" :value="worker.id" />
      </el-select>
      <el-select v-model="query.statuses" multiple collapse-tags collapse-tags-tooltip placeholder="统计状态" style="width:220px">
        <el-option label="已发放" value="paid" />
        <el-option label="已确认" value="confirmed" />
        <el-option label="已发布" value="published" />
        <el-option label="有疑问" value="feedback" />
        <el-option label="草稿" value="draft" />
        <el-option label="全部非撤回" value="all" />
      </el-select>
      <el-select v-model="query.item_categories" multiple collapse-tags placeholder="项目类别" style="width:180px">
        <el-option label="收入项" value="income" />
        <el-option label="扣减项" value="deduction" />
        <el-option label="公司承担" value="company" />
      </el-select>
      <el-button type="primary" @click="load">查询统计</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <div class="summary-grid">
      <div v-for="item in cards" :key="item.label" class="summary-card">
        <span class="muted">{{ item.label }}</span>
        <strong>{{ item.value }}</strong>
      </div>
    </div>

    <el-row :gutter="16">
      <el-col :span="14">
        <el-card>
          <template #header>每月薪资合计</template>
          <el-table :data="data.monthly || []" border height="360">
            <el-table-column prop="salary_month" label="月份" width="110" />
            <el-table-column prop="record_count" label="记录数" width="90" />
            <el-table-column prop="worker_count" label="人数" width="80" />
            <el-table-column label="税前工资"><template #default="{row}">¥{{ money(row.gross_total) }}</template></el-table-column>
            <el-table-column label="实发工资"><template #default="{row}">¥{{ money(row.net_total) }}</template></el-table-column>
            <el-table-column label="公司五险一金"><template #default="{row}">¥{{ money(row.company_social_total) }}</template></el-table-column>
            <el-table-column label="公司总成本"><template #default="{row}">¥{{ money(row.company_cost_total) }}</template></el-table-column>
          </el-table>
        </el-card>
      </el-col>
      <el-col :span="10">
        <el-card>
          <template #header>支出构成</template>
          <div class="bar-list">
            <div v-for="item in topItems" :key="`${item.category}-${item.item_name}`" class="bar-row">
              <div class="bar-meta">
                <span>{{ item.item_name }}</span>
                <strong>¥{{ money(item.amount) }}</strong>
              </div>
              <div class="bar-track">
                <div class="bar-fill" :class="item.category" :style="{ width: barWidth(item.amount) }"></div>
              </div>
            </div>
            <el-empty v-if="!topItems.length" description="暂无统计数据" />
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="16" class="section-row">
      <el-col :span="12">
        <el-card>
          <template #header>每人累计薪资发放总额</template>
          <el-table :data="data.workers || []" border height="420">
            <el-table-column prop="worker_name" label="护工" width="120" />
            <el-table-column prop="record_count" label="月份数" width="90" />
            <el-table-column label="税前工资"><template #default="{row}">¥{{ money(row.gross_total) }}</template></el-table-column>
            <el-table-column label="实发工资"><template #default="{row}">¥{{ money(row.net_total) }}</template></el-table-column>
            <el-table-column label="公司总成本"><template #default="{row}">¥{{ money(row.company_cost_total) }}</template></el-table-column>
          </el-table>
        </el-card>
      </el-col>
      <el-col :span="12">
        <el-card>
          <template #header>每一项内容合计</template>
          <el-table :data="displayItems" border height="420">
            <el-table-column label="类别" width="110">
              <template #default="{row}">{{ categoryText[row.category] || row.category }}</template>
            </el-table-column>
            <el-table-column prop="item_name" label="项目" />
            <el-table-column label="合计金额" width="160"><template #default="{row}">¥{{ money(row.amount) }}</template></el-table-column>
          </el-table>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import http from '../api/http';

const now = new Date();
const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
const defaultQuery = () => ({
  start_month: `${now.getFullYear()}-01`,
  end_month: currentMonth,
  worker_ids: [],
  statuses: ['paid'],
  item_categories: ['income', 'deduction', 'company']
});
const query = reactive(defaultQuery());
const workers = ref([]);
const data = ref({ summary: {}, monthly: [], workers: [], items: [] });
const categoryText = { income: '收入项', deduction: '扣减项', company: '公司承担' };
const money = (value) => Number(value || 0).toFixed(2);

const cards = computed(() => {
  const s = data.value.summary || {};
  return [
    { label: '薪资记录数', value: Number(s.record_count || 0) },
    { label: '涉及护工人数', value: Number(s.worker_count || 0) },
    { label: '税前工资合计', value: `¥${money(s.gross_total)}` },
    { label: '实发工资合计', value: `¥${money(s.net_total)}` },
    { label: '公司五险一金', value: `¥${money(s.company_social_total)}` },
    { label: '公司总成本', value: `¥${money(s.company_cost_total)}` }
  ];
});

const displayItems = computed(() => {
  const categories = query.item_categories || [];
  if (!categories.length) return data.value.items || [];
  return (data.value.items || []).filter((item) => categories.includes(item.category));
});
const topItems = computed(() => displayItems.value.slice(0, 8));
const maxItemAmount = computed(() => Math.max(...topItems.value.map((item) => Number(item.amount || 0)), 0));
function barWidth(amount) {
  if (!maxItemAmount.value) return '0%';
  return `${Math.max(6, Math.round((Number(amount || 0) / maxItemAmount.value) * 100))}%`;
}

async function load() {
  const statuses = query.statuses.includes('all') ? 'all' : query.statuses.join(',');
  data.value = await http.get('/admin/salary-statistics', {
    params: {
      start_month: query.start_month,
      end_month: query.end_month,
      worker_ids: query.worker_ids.join(','),
      statuses
    }
  });
}

function resetQuery() {
  Object.assign(query, defaultQuery());
  load();
}

onMounted(async () => {
  workers.value = await http.get('/admin/workers');
  await load();
});
</script>

<style scoped>
.statistics-page :deep(.el-card) { margin-bottom: 16px; }
.section-row { margin-top: 16px; }
.bar-list { min-height: 320px; display: flex; flex-direction: column; gap: 14px; }
.bar-meta { display: flex; justify-content: space-between; gap: 12px; font-size: 14px; }
.bar-track { height: 10px; background: #eef2f7; border-radius: 999px; overflow: hidden; margin-top: 6px; }
.bar-fill { height: 100%; background: #409eff; border-radius: 999px; }
.bar-fill.company { background: #67c23a; }
.bar-fill.deduction { background: #e6a23c; }
</style>

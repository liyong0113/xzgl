<template>
  <div class="page performance-page">
    <div class="toolbar">
      <el-input v-model="settings.salary_month" placeholder="核算月份 2026-05" style="width: 160px" />
      <el-input-number v-model="settings.month_days" :min="1" :max="31" :precision="0" />
      <span class="field-label">本月天数</span>
      <el-input-number v-model="settings.base_workload" :min="0" :step="0.5" :precision="1" />
      <span class="field-label">基础工作量</span>
      <el-input-number v-model="settings.reward_per_workload" :min="0" :step="50" :precision="0" />
      <span class="field-label">每超额工作量奖励</span>
      <el-button type="primary" @click="ensureWorkers">生成护工汇总</el-button>
      <el-button @click="addResident">添加老人</el-button>
      <el-button @click="addWorker">添加护工</el-button>
      <el-button @click="downloadCsv">导出绩效汇总</el-button>
    </div>

    <div class="summary-grid">
      <div v-for="item in cards" :key="item.label" class="summary-card">
        <span class="muted">{{ item.label }}</span>
        <strong>{{ item.value }}</strong>
      </div>
    </div>

    <el-row :gutter="16">
      <el-col :span="8">
        <el-card>
          <template #header>护理等级系数</template>
          <el-table :data="levelRules" border>
            <el-table-column label="护理等级">
              <template #default="{ row }">
                <el-input v-model="row.name" />
              </template>
            </el-table-column>
            <el-table-column label="系数" width="150">
              <template #default="{ row }">
                <el-input-number v-model="row.coefficient" :min="0" :step="0.5" :precision="2" class="small-number" />
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>
      <el-col :span="16">
        <el-card>
          <template #header>规则口径</template>
          <div class="rule-grid">
            <div>
              <span class="muted">老人有效工作量</span>
              <strong>等级系数 × 在院天数 / 本月天数</strong>
            </div>
            <div>
              <span class="muted">责任奖励</span>
              <strong>max(0, 总有效工作量 - 基础工作量) × 单价 × 70%</strong>
            </div>
            <div>
              <span class="muted">楼层协作池</span>
              <strong>超额奖励总额 × 30%</strong>
            </div>
            <div>
              <span class="muted">协作池分配</span>
              <strong>40%按出勤天数，60%按通班/夜班次数</strong>
            </div>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-card class="section-card">
      <template #header>
        <div class="card-header">
          <span>老人工作量明细</span>
          <div class="header-actions">
            <el-button text type="primary" @click="sortResidentsByWorker">按护工集中排序</el-button>
            <el-button text type="primary" @click="addResident">新增一行</el-button>
          </div>
        </div>
      </template>
      <el-table :data="residentRows" border height="390">
        <el-table-column label="序号" width="70" fixed>
          <template #default="{ $index }">{{ $index + 1 }}</template>
        </el-table-column>
        <el-table-column label="楼层" width="110">
          <template #default="{ row }"><el-input v-model="row.floor" /></template>
        </el-table-column>
        <el-table-column label="责任护工" width="130">
          <template #default="{ row }"><el-input v-model="row.worker_name" /></template>
        </el-table-column>
        <el-table-column label="老人姓名" width="130">
          <template #default="{ row }"><el-input v-model="row.elder_name" /></template>
        </el-table-column>
        <el-table-column label="护理等级" width="140">
          <template #default="{ row }">
            <el-select v-model="row.care_level" filterable allow-create default-first-option>
              <el-option v-for="level in levelRules" :key="level.name" :label="level.name" :value="level.name" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="离院天数" width="140">
          <template #default="{ row }">
            <el-input-number v-model="row.away_days" :min="0" :max="settings.month_days" :step="0.5" :precision="1" class="small-number" />
          </template>
        </el-table-column>
        <el-table-column label="在院天数" width="100">
          <template #default="{ row }">{{ residentCalc(row).inDays.toFixed(1) }}</template>
        </el-table-column>
        <el-table-column label="等级系数" width="100">
          <template #default="{ row }">{{ residentCalc(row).coefficient.toFixed(2) }}</template>
        </el-table-column>
        <el-table-column label="有效工作量" width="120">
          <template #default="{ row }">{{ residentCalc(row).workload.toFixed(2) }}</template>
        </el-table-column>
        <el-table-column label="备注">
          <template #default="{ row }"><el-input v-model="row.remark" /></template>
        </el-table-column>
        <el-table-column label="位置/操作" width="260" fixed="right">
          <template #default="{ $index }">
            <div class="row-actions">
              <el-button text :disabled="$index === 0" @click="moveResident($index, -1)">上移</el-button>
              <el-button text :disabled="$index === residentRows.length - 1" @click="moveResident($index, 1)">下移</el-button>
              <el-button text :disabled="$index === 0" @click="moveResidentTo($index, 0)">置顶</el-button>
              <el-button text :disabled="$index === residentRows.length - 1" @click="moveResidentTo($index, residentRows.length - 1)">置底</el-button>
              <el-button text type="primary" @click="insertResidentAfter($index)">插入</el-button>
              <el-button text type="danger" @click="deleteResident($index)">删除</el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-card class="section-card">
      <template #header>
        <div class="card-header">
          <span>护工协作池分配</span>
          <el-button text type="primary" @click="ensureWorkers">从老人明细生成</el-button>
        </div>
      </template>
      <el-table :data="workerRows" border height="360">
        <el-table-column label="楼层" width="110">
          <template #default="{ row }"><el-input v-model="row.floor" /></template>
        </el-table-column>
        <el-table-column label="护工姓名" width="130">
          <template #default="{ row }"><el-input v-model="row.worker_name" /></template>
        </el-table-column>
        <el-table-column label="出勤天数" width="150">
          <template #default="{ row }">
            <el-input-number v-model="row.attendance_days" :min="0" :step="0.5" :precision="1" class="small-number" />
          </template>
        </el-table-column>
        <el-table-column label="通班/夜班次数" width="160">
          <template #default="{ row }">
            <el-input-number v-model="row.shift_count" :min="0" :precision="0" class="small-number" />
          </template>
        </el-table-column>
        <el-table-column label="异常扣减" width="150">
          <template #default="{ row }">
            <el-input-number v-model="row.abnormal_deduction" :min="0" :precision="2" class="small-number" />
          </template>
        </el-table-column>
        <el-table-column label="总有效工作量" width="130">
          <template #default="{ row }">{{ workerCalc(row).workload.toFixed(2) }}</template>
        </el-table-column>
        <el-table-column label="责任70%奖励" width="130">
          <template #default="{ row }">¥{{ money(workerCalc(row).responsibilityReward) }}</template>
        </el-table-column>
        <el-table-column label="协作池发放" width="130">
          <template #default="{ row }">¥{{ money(workerCalc(row).actualPoolReward) }}</template>
        </el-table-column>
        <el-table-column label="绩效合计" width="130">
          <template #default="{ row }"><span class="money">¥{{ money(workerCalc(row).totalReward) }}</span></template>
        </el-table-column>
        <el-table-column label="负荷状态" width="130">
          <template #default="{ row }">
            <el-tag :type="statusType(workerCalc(row).status)">{{ workerCalc(row).status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="80" fixed="right">
          <template #default="{ $index }">
            <el-button text type="danger" @click="workerRows.splice($index, 1)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-card class="section-card">
      <template #header>绩效汇总</template>
      <el-table :data="summaryRows" border>
        <el-table-column prop="floor" label="楼层" width="100" />
        <el-table-column prop="worker_name" label="护工姓名" width="120" />
        <el-table-column label="有效工作量" width="120"><template #default="{ row }">{{ row.workload.toFixed(2) }}</template></el-table-column>
        <el-table-column prop="status" label="负荷状态" width="130" />
        <el-table-column label="责任奖励" width="130"><template #default="{ row }">¥{{ money(row.responsibilityReward) }}</template></el-table-column>
        <el-table-column label="协作池发放" width="130"><template #default="{ row }">¥{{ money(row.actualPoolReward) }}</template></el-table-column>
        <el-table-column label="绩效合计" width="130"><template #default="{ row }"><span class="money">¥{{ money(row.totalReward) }}</span></template></el-table-column>
        <el-table-column prop="remark" label="备注" />
      </el-table>
    </el-card>
  </div>
</template>

<script setup>
import { computed, reactive, ref } from 'vue';
import { performanceSeed } from '../data/caregiverPerformanceSeed';

const now = new Date();
const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
const settings = reactive({
  salary_month: currentMonth,
  month_days: performanceSeed.settings.month_days,
  base_workload: performanceSeed.settings.base_workload,
  reward_per_workload: performanceSeed.settings.reward_per_workload
});

const levelRules = reactive(performanceSeed.levels.map((item) => ({ ...item })));
const residentRows = ref(performanceSeed.residents.map((item) => ({ ...item })));
const workerRows = ref(performanceSeed.workers.map((item) => ({ ...item })));

const money = (value) => Number(value || 0).toFixed(2);
const roundMoney = (value) => Math.round(Number(value || 0) * 100) / 100;
const keyOf = (floor, workerName) => `${String(floor || '').trim()}::${String(workerName || '').trim()}`;

function levelCoefficient(levelName) {
  const rule = levelRules.find((item) => item.name === levelName);
  return Number(rule?.coefficient || 0);
}

function residentCalc(row) {
  const monthDays = Number(settings.month_days || 0);
  const awayDays = Math.min(Number(row.away_days || 0), monthDays);
  const inDays = Math.max(0, monthDays - awayDays);
  const coefficient = levelCoefficient(row.care_level);
  return {
    inDays,
    coefficient,
    workload: monthDays ? coefficient * inDays / monthDays : 0
  };
}

const workerWorkloadMap = computed(() => {
  const map = new Map();
  residentRows.value.forEach((row) => {
    const floor = String(row.floor || '').trim();
    const workerName = String(row.worker_name || '').trim();
    if (!floor || !workerName) return;
    const key = keyOf(floor, workerName);
    map.set(key, (map.get(key) || 0) + residentCalc(row).workload);
  });
  return map;
});

function baseWorkerReward(row) {
  const workload = workerWorkloadMap.value.get(keyOf(row.floor, row.worker_name)) || 0;
  const extraWorkload = Math.max(0, workload - Number(settings.base_workload || 0));
  const totalReward = extraWorkload * Number(settings.reward_per_workload || 0);
  return {
    workload,
    extraWorkload,
    totalReward,
    responsibilityReward: totalReward * 0.7,
    poolAmount: totalReward * 0.3
  };
}

const floorPoolMap = computed(() => {
  const map = new Map();
  workerRows.value.forEach((row) => {
    const floor = String(row.floor || '').trim();
    if (!floor) return;
    const base = baseWorkerReward(row);
    const current = map.get(floor) || { poolAmount: 0, attendanceDays: 0, shiftCount: 0 };
    current.poolAmount += base.poolAmount;
    current.attendanceDays += Number(row.attendance_days || 0);
    current.shiftCount += Number(row.shift_count || 0);
    map.set(floor, current);
  });
  return map;
});

function workloadStatus(workload) {
  if (!workload) return '未分配';
  if (workload < 4.5) return '偏轻';
  if (workload <= 5.5) return '合理';
  if (workload <= 8) return '偏重可奖';
  return '超负荷需调整';
}

function workerCalc(row) {
  const base = baseWorkerReward(row);
  const floorPool = floorPoolMap.value.get(String(row.floor || '').trim()) || { poolAmount: 0, attendanceDays: 0, shiftCount: 0 };
  const attendanceReward = floorPool.attendanceDays
    ? floorPool.poolAmount * 0.4 * Number(row.attendance_days || 0) / floorPool.attendanceDays
    : 0;
  const shiftReward = floorPool.shiftCount
    ? floorPool.poolAmount * 0.6 * Number(row.shift_count || 0) / floorPool.shiftCount
    : 0;
  const poolReward = attendanceReward + shiftReward;
  const actualPoolReward = Math.max(0, poolReward - Number(row.abnormal_deduction || 0));
  const responsibilityReward = base.responsibilityReward;
  return {
    workload: base.workload,
    extraWorkload: base.extraWorkload,
    totalBaseReward: base.totalReward,
    responsibilityReward,
    poolAmount: floorPool.poolAmount,
    attendanceReward,
    shiftReward,
    poolReward,
    actualPoolReward,
    totalReward: responsibilityReward + actualPoolReward,
    status: workloadStatus(base.workload)
  };
}

const summaryRows = computed(() => workerRows.value
  .filter((row) => String(row.floor || '').trim() || String(row.worker_name || '').trim())
  .map((row) => ({
    floor: row.floor,
    worker_name: row.worker_name,
    remark: row.remark,
    ...workerCalc(row)
  })));

const cards = computed(() => {
  const totalWorkload = summaryRows.value.reduce((sum, row) => sum + row.workload, 0);
  const totalResponsibility = summaryRows.value.reduce((sum, row) => sum + row.responsibilityReward, 0);
  const totalPool = summaryRows.value.reduce((sum, row) => sum + row.actualPoolReward, 0);
  const totalReward = summaryRows.value.reduce((sum, row) => sum + row.totalReward, 0);
  return [
    { label: '老人明细数', value: residentRows.value.length },
    { label: '护工人数', value: summaryRows.value.length },
    { label: '总有效工作量', value: totalWorkload.toFixed(2) },
    { label: '责任奖励合计', value: `¥${money(totalResponsibility)}` },
    { label: '协作池发放', value: `¥${money(totalPool)}` },
    { label: '绩效总额', value: `¥${money(totalReward)}` }
  ];
});

function addResident() {
  residentRows.value.push({ floor: '', worker_name: '', elder_name: '', care_level: '介护', away_days: 0, remark: '' });
}

function insertResidentAfter(index) {
  const current = residentRows.value[index] || {};
  residentRows.value.splice(index + 1, 0, {
    floor: current.floor || '',
    worker_name: current.worker_name || '',
    elder_name: '',
    care_level: current.care_level || '介护',
    away_days: 0,
    remark: ''
  });
}

function deleteResident(index) {
  residentRows.value.splice(index, 1);
}

function moveResident(index, offset) {
  moveResidentTo(index, index + offset);
}

function moveResidentTo(fromIndex, toIndex) {
  if (fromIndex === toIndex) return;
  if (fromIndex < 0 || fromIndex >= residentRows.value.length) return;
  const target = Math.max(0, Math.min(toIndex, residentRows.value.length - 1));
  const [row] = residentRows.value.splice(fromIndex, 1);
  residentRows.value.splice(target, 0, row);
}

function sortResidentsByWorker() {
  residentRows.value = residentRows.value
    .map((row, index) => ({ ...row, __index: index }))
    .sort((a, b) => {
      const floorCompare = String(a.floor || '').localeCompare(String(b.floor || ''), 'zh-Hans-CN', { numeric: true });
      if (floorCompare) return floorCompare;
      const workerCompare = String(a.worker_name || '').localeCompare(String(b.worker_name || ''), 'zh-Hans-CN', { numeric: true });
      if (workerCompare) return workerCompare;
      return a.__index - b.__index;
    })
    .map(({ __index, ...row }) => row);
}

function addWorker() {
  workerRows.value.push({ floor: '', worker_name: '', attendance_days: 0, shift_count: 0, abnormal_deduction: 0, remark: '' });
}

function ensureWorkers() {
  const existing = new Set(workerRows.value.map((row) => keyOf(row.floor, row.worker_name)));
  residentRows.value.forEach((row) => {
    const floor = String(row.floor || '').trim();
    const workerName = String(row.worker_name || '').trim();
    const key = keyOf(floor, workerName);
    if (!floor || !workerName || existing.has(key)) return;
    workerRows.value.push({ floor, worker_name: workerName, attendance_days: 26, shift_count: 8, abnormal_deduction: 0, remark: '' });
    existing.add(key);
  });
}

function statusType(status) {
  if (status === '合理') return 'success';
  if (status === '偏重可奖') return 'warning';
  if (status === '超负荷需调整') return 'danger';
  if (status === '偏轻') return 'info';
  return '';
}

function downloadCsv() {
  const headers = ['核算月份', '楼层', '护工姓名', '有效工作量', '负荷状态', '责任奖励', '协作池发放', '绩效合计', '备注'];
  const lines = summaryRows.value.map((row) => [
    settings.salary_month,
    row.floor,
    row.worker_name,
    row.workload.toFixed(2),
    row.status,
    roundMoney(row.responsibilityReward),
    roundMoney(row.actualPoolReward),
    roundMoney(row.totalReward),
    row.remark || ''
  ]);
  const csv = `\uFEFF${[headers, ...lines].map((line) => line.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')}`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${settings.salary_month || '本月'}护工绩效汇总.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
</script>

<style scoped>
.performance-page :deep(.el-card) {
  margin-bottom: 16px;
}

.field-label {
  margin-left: -8px;
  color: #6b7280;
  font-size: 14px;
}

.section-card {
  margin-top: 16px;
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.header-actions,
.row-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}

.rule-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(220px, 1fr));
  gap: 14px;
}

.rule-grid > div {
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  padding: 14px;
  background: #fbfdff;
}

.rule-grid strong {
  display: block;
  margin-top: 8px;
  font-size: 15px;
}

.small-number {
  width: 112px;
}
</style>

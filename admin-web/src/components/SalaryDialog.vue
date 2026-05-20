<template>
  <el-dialog :model-value="modelValue" :title="form.id ? '编辑薪资' : '新增薪资'" width="1080px" @close="$emit('update:modelValue', false)">
    <el-form :model="form" label-width="150px" class="salary-form">
      <el-divider content-position="left">基础信息</el-divider>
      <el-row :gutter="12">
        <el-col :span="8"><el-form-item label="薪资月份"><el-input v-model="form.salary_month" placeholder="2026-05" :disabled="!!form.id" /></el-form-item></el-col>
        <el-col :span="8"><el-form-item label="护工"><el-select v-model="form.worker_id" filterable :disabled="!!form.id"><el-option v-for="w in workers" :key="w.id" :label="w.name" :value="w.id" /></el-select></el-form-item></el-col>
        <el-col :span="8"><el-form-item label="基本工资"><el-input-number v-model="form.base_salary" :min="0" class="salary-number" /></el-form-item></el-col>
      </el-row>
      <el-divider content-position="left">出勤信息</el-divider>
      <el-row :gutter="12">
        <el-col v-for="f in attendance" :key="f.key" :span="12">
          <el-form-item :label="f.label">
            <el-input-number v-model="form[f.key]" :min="0" :step="0.5" :precision="1" class="salary-number" />
          </el-form-item>
        </el-col>
      </el-row>
      <el-form-item label="加班日期">
        <el-input v-model="form.overtime_dates" placeholder="例如：2026-05-03、2026-05-18" />
      </el-form-item>
      <el-divider content-position="left">服务绩效</el-divider>
      <el-row :gutter="12">
        <el-col :span="8">
          <el-form-item label="长者服务绩效提成">
            <el-input-number v-model="form.service_commission" :min="0" :step="0.1" :precision="1" class="salary-number" />
          </el-form-item>
        </el-col>
      </el-row>
      <el-divider content-position="left">奖扣信息</el-divider>
      <el-row :gutter="12"><el-col v-for="f in moneyFields" :key="f.key" :span="12"><el-form-item :label="f.label"><el-input-number v-model="form[f.key]" :min="0" class="salary-number" /></el-form-item></el-col></el-row>
      <el-form-item label="奖励说明"><el-input v-model="form.reward_reason" /></el-form-item>
      <el-form-item label="扣款说明"><el-input v-model="form.deduction_reason" /></el-form-item>
      <el-divider content-position="left">灵活明细项</el-divider>
      <div class="toolbar"><el-button @click="addItem('income')">添加收入项</el-button><el-button @click="addItem('deduction')">添加扣款项</el-button></div>
      <el-table :data="form.items" border>
        <el-table-column label="类型" width="110"><template #default="{row}"><el-tag>{{ row.item_type === 'income' ? '收入项' : '扣款项' }}</el-tag></template></el-table-column>
        <el-table-column label="名称"><template #default="{row}"><el-input v-model="row.item_name" /></template></el-table-column>
        <el-table-column label="金额"><template #default="{row}"><el-input-number v-model="row.amount" :min="0" class="item-number" /></template></el-table-column>
        <el-table-column label="备注"><template #default="{row}"><el-input v-model="row.remark" /></template></el-table-column>
        <el-table-column label="操作" width="80"><template #default="{ $index }"><el-button text type="danger" @click="form.items.splice($index,1)">删除</el-button></template></el-table-column>
      </el-table>
      <el-divider content-position="left">汇总</el-divider>
      <el-alert :closable="false" type="success">
        税前工资：¥{{ totals.gross.toFixed(2) }}　个人五险一金：¥{{ Number(form.social_security_amount || 0).toFixed(2) }}　公司五险一金：¥{{ Number(form.company_social_security_amount || 0).toFixed(2) }}　实发工资：¥{{ totals.net.toFixed(2) }}
      </el-alert>
      <el-form-item label="管理备注" style="margin-top:14px"><el-input v-model="form.remark" type="textarea" /></el-form-item>
    </el-form>
    <template #footer><el-button @click="$emit('update:modelValue', false)">取消</el-button><el-button type="primary" @click="save">保存草稿</el-button></template>
  </el-dialog>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import http from '../api/http';
const props = defineProps({ modelValue: Boolean, salary: Object });
const emit = defineEmits(['update:modelValue', 'saved']);
const workers = ref([]);
const blank = () => ({ salary_month: '2026-05', worker_id: '', base_salary: 0, attendance_days: 0, leave_days: 0, absent_days: 0, overtime_hours: 0, overtime_dates: '', service_count: 0, service_hours: 0, service_commission: 0, performance_score: 0, performance_bonus: 0, reward_amount: 0, reward_reason: '', deduction_amount: 0, deduction_reason: '', social_security_amount: 0, company_social_security_amount: 0, other_deduction_amount: 0, remark: '', items: [] });
const form = reactive(blank());
const attendance = [{ key: 'attendance_days', label: '出勤天数' }, { key: 'leave_days', label: '请假天数' }, { key: 'absent_days', label: '旷工天数' }, { key: 'overtime_hours', label: '加班天数' }];
const moneyFields = [{ key: 'reward_amount', label: '奖励金额' }, { key: 'deduction_amount', label: '扣款金额' }, { key: 'social_security_amount', label: '五险一金个人缴纳' }, { key: 'company_social_security_amount', label: '五险一金公司缴纳' }];
const totals = computed(() => {
  const income = form.items.filter(i => i.item_type === 'income').reduce((s, i) => s + Number(i.amount || 0), 0);
  const deduction = form.items.filter(i => i.item_type === 'deduction').reduce((s, i) => s + Number(i.amount || 0), 0);
  const gross = Number(form.base_salary || 0) + Number(form.service_commission || 0) + Number(form.reward_amount || 0) + income;
  return { gross, net: gross - Number(form.deduction_amount || 0) - Number(form.social_security_amount || 0) - Number(form.other_deduction_amount || 0) - deduction };
});
watch(() => props.modelValue, async (v) => {
  if (!v) return;
  workers.value = await http.get('/admin/workers');
  Object.assign(form, blank(), props.salary || {});
  if (props.salary?.id) {
    const detail = await http.get(`/admin/salaries/${props.salary.id}`);
    Object.assign(form, detail);
    form.items = detail.items || [];
  }
});
function addItem(type) { form.items.push({ item_type: type, item_name: '', amount: 0, remark: '' }); }
async function save() {
  const payload = {
    ...form,
    service_count: 0,
    service_hours: 0,
    performance_score: 0,
    performance_bonus: 0,
    other_deduction_amount: 0
  };
  form.id ? await http.put(`/admin/salaries/${form.id}`, payload) : await http.post('/admin/salaries', payload);
  ElMessage.success('已保存');
  emit('saved');
}
</script>

<style scoped>
.salary-form :deep(.salary-number) {
  width: 240px;
  max-width: 100%;
}

.salary-form :deep(.salary-number .el-input__wrapper) {
  min-width: 96px;
}

.salary-form :deep(.salary-number .el-input__inner) {
  min-width: 72px;
  font-size: 15px;
  font-weight: 600;
}

.salary-form :deep(.item-number) {
  width: 180px;
  max-width: 100%;
}
</style>

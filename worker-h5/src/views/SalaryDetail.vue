<template>
  <main class="shell" v-if="salary">
    <div class="topbar">
      <h1 class="title">薪资详情</h1>
      <span class="tag">{{ statusText[salary.status] }}</span>
    </div>
    <section class="card">
      <div class="row"><span class="label">薪资月份</span><span class="value">{{ salary.salary_month }}</span></div>
      <div class="row"><span class="label">护工姓名</span><span class="value">{{ salary.worker_name }}</span></div>
      <div class="row"><span class="label">实发工资</span><strong class="value">¥{{ money(salary.net_amount) }}</strong></div>
    </section>
    <section class="card">
      <h2>出勤信息</h2>
      <Info label="出勤天数" :value="salary.attendance_days" />
      <Info label="请假天数" :value="salary.leave_days" />
      <Info label="旷工天数" :value="salary.absent_days" />
      <Info label="加班天数" :value="dayValue(salary.overtime_hours)" />
      <Info label="加班日期" :value="salary.overtime_dates || '-'" />
    </section>
    <section class="card">
      <h2>服务绩效</h2>
      <Info label="长者服务绩效提成" :value="`¥${money1(salary.service_commission)}`" />
    </section>
    <section class="card">
      <h2>奖扣信息</h2>
      <Info label="奖励金额" :value="`¥${money(salary.reward_amount)}`" />
      <Info label="奖励说明" :value="salary.reward_reason || '-'" />
      <Info label="扣款金额" :value="`¥${money(salary.deduction_amount)}`" />
      <Info label="扣款说明" :value="salary.deduction_reason || '-'" />
      <Info label="五险一金个人缴纳" :value="`¥${money(salary.social_security_amount)}`" />
      <Info label="五险一金公司缴纳" :value="`¥${money(salary.company_social_security_amount)}`" />
      <Info label="其他扣款" :value="`¥${money(salary.other_deduction_amount)}`" />
    </section>
    <section class="card">
      <h2>其他明细</h2>
      <Info v-for="item in salary.items" :key="item.id" :label="`${item.item_name}（${item.item_type === 'income' ? '收入' : '扣款'}）`" :value="`¥${money(item.amount)}`" />
      <div v-if="!salary.items?.length" class="subtitle">无其他明细</div>
    </section>
    <section class="card">
      <h2>薪资汇总</h2>
      <Info label="税前工资" :value="`¥${money(salary.gross_amount)}`" />
      <Info label="实发工资" :value="`¥${money(salary.net_amount)}`" />
    </section>
    <section class="card">
      <h2>时间与反馈</h2>
      <Info label="发布时间" :value="salary.published_at || '-'" />
      <Info label="确认时间" :value="salary.confirmed_at || '-'" />
      <Info label="反馈时间" :value="salary.feedback_at || '-'" />
      <Info label="发放时间" :value="salary.paid_at || '-'" />
      <Info label="我的疑问" :value="salary.worker_feedback || '无'" />
      <Info label="后台回复" :value="salary.feedback_reply || '无'" />
    </section>
    <section class="card actions" v-if="salary.status === 'published'">
      <button class="btn" @click="confirmSalary">确认无误</button>
      <textarea v-model="feedbackText" class="textarea" placeholder="如有疑问，请填写需要核对的内容"></textarea>
      <button class="btn secondary" @click="submitFeedback">我有疑问</button>
    </section>
    <section class="card subtitle" v-else>{{ stateTip[salary.status] }}</section>
  </main>
</template>

<script setup>
import { h, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import http from '../api';

const Info = {
  props: ['label', 'value'],
  setup(props) {
    return () => h('div', { class: 'row' }, [
      h('span', { class: 'label' }, props.label),
      h('span', { class: 'value' }, String(props.value ?? '-'))
    ]);
  }
};

const route = useRoute();
const salary = ref(null);
const feedbackText = ref('');
const statusText = { published: '已发布', confirmed: '已确认', feedback: '有疑问', paid: '已发放' };
const stateTip = { feedback: '已提交疑问，等待处理', confirmed: '已确认', paid: '已发放' };
const money = (v) => Number(v || 0).toFixed(2);
const money1 = (v) => Number(v || 0).toFixed(1);
const dayValue = (v) => Number(v || 0).toFixed(1);

async function load() {
  salary.value = await http.get(`/worker/my-salaries/${route.params.id}`);
}

async function confirmSalary() {
  if (!window.confirm('确认本月薪资无误？')) return;
  await http.post(`/worker/my-salaries/${route.params.id}/confirm`);
  await load();
}

async function submitFeedback() {
  const feedback = feedbackText.value.trim();
  if (!feedback) return window.alert('请填写疑问内容');
  await http.post(`/worker/my-salaries/${route.params.id}/feedback`, { feedback });
  feedbackText.value = '';
  await load();
}

onMounted(load);
</script>

<style scoped>
h2 { font-size: 17px; margin: 0 0 8px; }
</style>

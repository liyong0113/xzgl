<template>
  <main class="shell">
    <div class="topbar">
      <div>
        <h1 class="title">{{ me.name || '护工' }}</h1>
        <div class="subtitle">当前月份：{{ currentMonth }}</div>
      </div>
      <span v-if="latest" class="tag">{{ statusText[latest.status] }}</span>
    </div>
    <section class="card" v-if="latest">
      <div class="label">最新薪资</div>
      <div class="row"><span>{{ latest.salary_month }}</span><strong>{{ statusText[latest.status] }}</strong></div>
      <div class="money">实发工资 ¥{{ Number(latest.net_amount || 0).toFixed(2) }}</div>
      <button class="btn" @click="$router.push(`/salaries/${latest.id}`)">查看详情</button>
    </section>
    <section class="card empty" v-else>暂无已发布薪资</section>
    <section class="card subtitle">薪资发布后可查看，如有疑问请及时反馈。</section>
    <Tabs />
  </main>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import http from '../api';
import Tabs from '../components/Tabs.vue';

const statusText = { published: '已发布', confirmed: '已确认', feedback: '有疑问', paid: '已发放' };
const me = ref({});
const latest = ref(null);
const d = new Date();
const currentMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

onMounted(async () => {
  me.value = await http.get('/worker/me');
  const salaries = await http.get('/worker/my-salaries');
  latest.value = salaries[0] || null;
});
</script>

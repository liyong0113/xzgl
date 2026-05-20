<template>
  <main class="shell">
    <div class="topbar"><h1 class="title">我的薪资</h1></div>
    <section v-for="item in rows" :key="item.id" class="card" @click="$router.push(`/salaries/${item.id}`)">
      <div class="row"><strong>{{ item.salary_month }} 薪资</strong><span class="tag">{{ statusText[item.status] }}</span></div>
      <div class="money">实发工资 ¥{{ Number(item.net_amount || 0).toFixed(2) }}</div>
      <div class="subtitle">发布时间：{{ item.published_at || '-' }}</div>
      <div class="subtitle">发放时间：{{ item.paid_at || '-' }}</div>
    </section>
    <section v-if="!rows.length" class="card empty">暂无已发布薪资</section>
    <Tabs />
  </main>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import http from '../api';
import Tabs from '../components/Tabs.vue';

const rows = ref([]);
const statusText = { published: '已发布', confirmed: '已确认', feedback: '有疑问', paid: '已发放' };

onMounted(async () => {
  rows.value = await http.get('/worker/my-salaries');
});
</script>

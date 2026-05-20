<template>
  <main class="shell login">
    <section class="card">
      <h1 class="title">润民薪资查询</h1>
      <p class="subtitle">护工本人登录后，只能查看自己的薪资。</p>
      <input v-model="form.phone" class="input" placeholder="手机号" />
      <input v-model="form.password" class="input" placeholder="密码" type="password" @keyup.enter="login" />
      <button class="btn" :disabled="loading" @click="login">{{ loading ? '登录中...' : '登录' }}</button>
      <p v-if="error" class="subtitle">{{ error }}</p>
    </section>
  </main>
</template>

<script setup>
import { reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import http from '../api';

const router = useRouter();
const loading = ref(false);
const error = ref('');
const form = reactive({ phone: '13900000001', password: '123456' });

async function login() {
  error.value = '';
  loading.value = true;
  try {
    const data = await http.post('/auth/login', form);
    if (data.user.role !== 'worker') {
      error.value = '管理员账号不能登录护工查询端';
      return;
    }
    localStorage.setItem('worker_token', data.token);
    localStorage.setItem('worker_user', JSON.stringify(data.user));
    router.replace('/home');
  } catch (err) {
    error.value = err.message;
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.login { display: grid; align-items: center; padding-bottom: 18px; }
.btn { margin-top: 14px; }
</style>

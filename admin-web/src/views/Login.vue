<template>
  <div class="login-wrap">
    <el-card class="login-card">
      <h2>润民护工薪资绩效管理系统</h2>
      <el-form :model="form" label-position="top" @keyup.enter="submit">
        <el-form-item label="手机号"><el-input v-model="form.phone" /></el-form-item>
        <el-form-item label="密码"><el-input v-model="form.password" type="password" show-password /></el-form-item>
        <el-button type="primary" :loading="loading" class="login-btn" @click="submit">登录后台</el-button>
      </el-form>
    </el-card>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { useAuthStore } from '../stores/auth';

const router = useRouter();
const auth = useAuthStore();
const loading = ref(false);
const form = reactive({ phone: '13800000000', password: '123456' });

async function submit() {
  loading.value = true;
  try {
    await auth.login(form);
    ElMessage.success('登录成功');
    router.push('/dashboard');
  } catch (err) {
    if (err.message === '护工账号无权登录后台') {
      ElMessage.error(err.message);
    }
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.login-wrap { min-height: 100vh; display: grid; place-items: center; background: #eef2f7; }
.login-card { width: 380px; border-radius: 8px; }
h2 { margin: 0 0 22px; font-size: 22px; }
.login-btn { width: 100%; }
</style>

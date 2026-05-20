<template>
  <main class="shell">
    <div class="topbar"><h1 class="title">我的</h1></div>
    <section class="card">
      <Info label="姓名" :value="me.name" />
      <Info label="手机号" :value="me.phone" />
      <Info label="岗位" :value="me.job_type" />
    </section>
    <section class="card">
      <h2>修改密码</h2>
      <input v-model="passwordForm.old_password" class="input" type="password" placeholder="原密码" />
      <input v-model="passwordForm.new_password" class="input" type="password" placeholder="新密码，至少6位" />
      <input v-model="passwordForm.confirm_password" class="input" type="password" placeholder="再次输入新密码" />
      <button class="btn" :disabled="changing" @click="changePassword">{{ changing ? '提交中...' : '保存新密码' }}</button>
      <p v-if="message" class="subtitle">{{ message }}</p>
    </section>
    <button class="btn danger" @click="logout">退出登录</button>
    <Tabs />
  </main>
</template>

<script setup>
import { h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import http from '../api';
import Tabs from '../components/Tabs.vue';

const Info = {
  props: ['label', 'value'],
  setup(props) {
    return () => h('div', { class: 'row' }, [
      h('span', { class: 'label' }, props.label),
      h('span', { class: 'value' }, String(props.value ?? '-'))
    ]);
  }
};

const router = useRouter();
const me = ref({});
const changing = ref(false);
const message = ref('');
const passwordForm = reactive({
  old_password: '',
  new_password: '',
  confirm_password: ''
});

onMounted(async () => {
  me.value = await http.get('/worker/me');
});

function logout() {
  localStorage.removeItem('worker_token');
  localStorage.removeItem('worker_user');
  router.replace('/login');
}

async function changePassword() {
  message.value = '';
  if (!passwordForm.old_password || !passwordForm.new_password) {
    message.value = '请填写原密码和新密码';
    return;
  }
  if (passwordForm.new_password.length < 6) {
    message.value = '新密码至少6位';
    return;
  }
  if (passwordForm.new_password !== passwordForm.confirm_password) {
    message.value = '两次新密码不一致';
    return;
  }
  changing.value = true;
  try {
    await http.post('/worker/change-password', {
      old_password: passwordForm.old_password,
      new_password: passwordForm.new_password
    });
    window.alert('密码已修改，请重新登录');
    logout();
  } catch (err) {
    message.value = err.message;
  } finally {
    changing.value = false;
  }
}
</script>

<style scoped>
h2 { font-size: 17px; margin: 0 0 8px; }
.btn { margin-top: 12px; }
</style>

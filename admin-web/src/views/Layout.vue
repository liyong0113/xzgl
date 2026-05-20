<template>
  <el-container class="layout">
    <el-aside width="220px">
      <div class="brand">润民薪资管理</div>
      <el-menu router :default-active="$route.path">
        <el-menu-item index="/dashboard">工作台</el-menu-item>
        <el-menu-item index="/workers">护工管理</el-menu-item>
        <el-menu-item index="/salaries">薪资管理</el-menu-item>
        <el-menu-item index="/caregiver-performance">护工绩效计算</el-menu-item>
        <el-menu-item index="/salary-statistics">薪资统计</el-menu-item>
        <el-menu-item index="/feedback">反馈处理</el-menu-item>
        <el-menu-item index="/logs">操作日志</el-menu-item>
        <el-menu-item index="/settings">系统设置</el-menu-item>
      </el-menu>
    </el-aside>
    <el-container>
      <el-header>
        <span>{{ auth.user?.name }}</span>
        <el-button text @click="logout">退出登录</el-button>
      </el-header>
      <el-main><router-view /></el-main>
    </el-container>
  </el-container>
</template>

<script setup>
import { useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';
const auth = useAuthStore();
const router = useRouter();
function logout() { auth.logout(); router.push('/login'); }
</script>

<style scoped>
.layout { min-height: 100vh; }
.brand { height: 56px; display: grid; place-items: center; font-weight: 700; border-bottom: 1px solid #e5e7eb; }
.el-aside { background: #fff; border-right: 1px solid #e5e7eb; }
.el-menu { border-right: none; }
.el-header { background: #fff; border-bottom: 1px solid #e5e7eb; display: flex; justify-content: flex-end; align-items: center; gap: 16px; }
.el-main { padding: 0; }
</style>

import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import Login from '../views/Login.vue';
import Layout from '../views/Layout.vue';
import Dashboard from '../views/Dashboard.vue';
import Workers from '../views/Workers.vue';
import Salaries from '../views/Salaries.vue';
import CaregiverPerformance from '../views/CaregiverPerformance.vue';
import SalaryStatistics from '../views/SalaryStatistics.vue';
import Feedback from '../views/Feedback.vue';
import Logs from '../views/Logs.vue';
import Settings from '../views/Settings.vue';

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/login', component: Login },
    {
      path: '/',
      component: Layout,
      redirect: '/dashboard',
      children: [
        { path: 'dashboard', component: Dashboard },
        { path: 'workers', component: Workers },
        { path: 'salaries', component: Salaries },
        { path: 'caregiver-performance', component: CaregiverPerformance },
        { path: 'salary-statistics', component: SalaryStatistics },
        { path: 'feedback', component: Feedback },
        { path: 'logs', component: Logs },
        { path: 'settings', component: Settings }
      ]
    }
  ]
});

router.beforeEach((to) => {
  const auth = useAuthStore();
  if (to.path !== '/login' && !auth.token) return '/login';
  if (to.path === '/login' && auth.token) return '/dashboard';
  return true;
});

export default router;

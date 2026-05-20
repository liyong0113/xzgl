import { createRouter, createWebHistory } from 'vue-router';
import Login from './views/Login.vue';
import Home from './views/Home.vue';
import SalaryList from './views/SalaryList.vue';
import SalaryDetail from './views/SalaryDetail.vue';
import Mine from './views/Mine.vue';

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/login', component: Login },
    { path: '/', redirect: '/home' },
    { path: '/home', component: Home },
    { path: '/salaries', component: SalaryList },
    { path: '/salaries/:id', component: SalaryDetail },
    { path: '/mine', component: Mine }
  ]
});

router.beforeEach((to) => {
  const token = localStorage.getItem('worker_token');
  if (to.path !== '/login' && !token) return '/login';
  if (to.path === '/login' && token) return '/home';
  return true;
});

export default router;

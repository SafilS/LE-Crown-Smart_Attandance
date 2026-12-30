import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from './stores/auth.js';
import LoginView from './views/LoginView.vue';
import DashboardView from './views/DashboardView.vue';
import ReviewView from './views/ReviewView.vue';
import EmployeesView from './views/EmployeesView.vue';
import SitesView from './views/SitesView.vue';
import ShiftsView from './views/ShiftsView.vue';
import ReportsView from './views/ReportsView.vue';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/login', name: 'login', component: LoginView, meta: { public: true } },
    { path: '/', name: 'dashboard', component: DashboardView, meta: { title: 'Dashboard' } },
    { path: '/review', name: 'review', component: ReviewView, meta: { title: 'Review queue' } },
    { path: '/employees', name: 'employees', component: EmployeesView, meta: { title: 'Employees' } },
    { path: '/sites', name: 'sites', component: SitesView, meta: { title: 'Sites' } },
    { path: '/shifts', name: 'shifts', component: ShiftsView, meta: { title: 'Shifts' } },
    { path: '/reports', name: 'reports', component: ReportsView, meta: { title: 'Reports' } },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
});

router.beforeEach(async (to) => {
  const auth = useAuthStore();
  if (!auth.ready) await auth.init();
  if (!to.meta.public && !auth.isAuthenticated) return { name: 'login' };
  if (to.name === 'login' && auth.isAuthenticated) return { name: 'dashboard' };
  return true;
});

export default router;

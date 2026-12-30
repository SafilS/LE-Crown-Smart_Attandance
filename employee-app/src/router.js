import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from './stores/auth.js';
import LoginView from './views/LoginView.vue';
import HomeView from './views/HomeView.vue';
import PunchView from './views/PunchView.vue';
import HistoryView from './views/HistoryView.vue';
import ProfileView from './views/ProfileView.vue';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/login', name: 'login', component: LoginView, meta: { public: true } },
    { path: '/', name: 'home', component: HomeView, meta: { tab: true } },
    { path: '/history', name: 'history', component: HistoryView, meta: { tab: true } },
    { path: '/profile', name: 'profile', component: ProfileView, meta: { tab: true } },
    { path: '/punch', name: 'punch', component: PunchView },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
});

router.beforeEach(async (to) => {
  const auth = useAuthStore();
  if (!auth.ready) await auth.init();
  if (!to.meta.public && !auth.isAuthenticated) return { name: 'login' };
  if (to.name === 'login' && auth.isAuthenticated) return { name: 'home' };
  return true;
});

export default router;

import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { api } from '../services/api.js';

export const useAuthStore = defineStore('auth', () => {
  const user = ref(null);
  const ready = ref(false);
  const error = ref('');

  const isAuthenticated = computed(() => Boolean(user.value && user.value.role === 'admin'));

  async function init() {
    if (!api.getToken()) {
      user.value = null;
      ready.value = true;
      return;
    }
    try {
      const me = await api.get('/api/me');
      if (me.role !== 'admin') {
        api.setToken(null);
        user.value = null;
        error.value = 'This panel is for admin accounts only.';
      } else {
        user.value = me;
      }
    } catch {
      api.setToken(null);
      user.value = null;
    } finally {
      ready.value = true;
    }
  }

  async function login(email, password) {
    error.value = '';
    const res = await api.post('/api/auth/login', { email: email.trim(), password });
    if (res.user.role !== 'admin') {
      throw new Error('This account is not an admin. Use the Employee Attendance app.');
    }
    api.setToken(res.token);
    user.value = res.user;
    return res.user;
  }

  function logout() {
    api.setToken(null);
    user.value = null;
    error.value = '';
  }

  return { user, ready, error, isAuthenticated, init, login, logout };
});

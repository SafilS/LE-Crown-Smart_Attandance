import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { api } from '../services/api.js';
import { getDeviceIdentity } from '../services/deviceService.js';

export const useAuthStore = defineStore('auth', () => {
  const user = ref(null);
  const ready = ref(false);
  const bindingDevice = ref(false);
  const deviceBlocked = ref(false);
  const bindError = ref('');
  const device = getDeviceIdentity();
  let pollTimer = null;

  const isAuthenticated = computed(() => Boolean(user.value));

  function evaluateDeviceState(u) {
    if (!u) {
      deviceBlocked.value = false;
      return;
    }
    if (u.deviceId && u.deviceId !== device.id) {
      deviceBlocked.value = true;
    } else {
      deviceBlocked.value = false;
    }
  }

  async function ensureDeviceBound() {
    if (!user.value || !user.value.active || user.value.role === 'admin') return;
    if (user.value.deviceId) {
      evaluateDeviceState(user.value);
      return;
    }
    bindingDevice.value = true;
    bindError.value = '';
    try {
      const updated = await api.post('/api/me/device', {
        deviceId: device.id,
        deviceModel: device.model,
      });
      user.value = updated;
      evaluateDeviceState(updated);
    } catch (e) {
      if (e.status === 409) {
        deviceBlocked.value = true;
      } else {
        bindError.value = e.message || 'Could not register this device.';
      }
    } finally {
      bindingDevice.value = false;
    }
  }

  async function refreshMe() {
    if (!api.getToken()) return;
    try {
      const me = await api.get('/api/me');
      user.value = me;
      await ensureDeviceBound();
    } catch (e) {
      if (e.status === 401) logout();
    }
  }

  function startPolling(ms = 30000) {
    stopPolling();
    pollTimer = setInterval(refreshMe, ms);
  }

  function stopPolling() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  async function init() {
    if (!api.getToken()) {
      user.value = null;
      ready.value = true;
      return;
    }
    try {
      const me = await api.get('/api/me');
      user.value = me;
      await ensureDeviceBound();
      startPolling();
    } catch {
      api.setToken(null);
      user.value = null;
    } finally {
      ready.value = true;
    }
  }

  async function login(email, password) {
    bindError.value = '';
    deviceBlocked.value = false;
    const res = await api.post('/api/auth/login', { email: email.trim(), password });
    api.setToken(res.token);
    user.value = res.user;
    await ensureDeviceBound();
    startPolling();
    return res.user;
  }

  function logout() {
    stopPolling();
    api.setToken(null);
    user.value = null;
    deviceBlocked.value = false;
    bindError.value = '';
  }

  return {
    user,
    ready,
    device,
    bindingDevice,
    deviceBlocked,
    bindError,
    isAuthenticated,
    init,
    login,
    logout,
    refreshMe,
    ensureDeviceBound,
  };
});

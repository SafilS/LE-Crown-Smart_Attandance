import { defineStore } from 'pinia';
import { ref } from 'vue';
import { api } from '../services/api.js';

export const useAdminStore = defineStore('admin', () => {
  const employees = ref([]);
  const sites = ref([]);
  const shifts = ref([]);
  const pendingReviews = ref([]);
  const loadingCore = ref(false);
  const coreError = ref('');
  const lastUpdatedAt = ref(null);
  let pollTimer = null;

  async function refreshCore() {
    loadingCore.value = employees.value.length === 0 && sites.value.length === 0;
    coreError.value = '';
    try {
      const [u, s, sh, p] = await Promise.all([
        api.get('/api/users'),
        api.get('/api/sites'),
        api.get('/api/shifts'),
        api.get('/api/attendance/pending'),
      ]);
      employees.value = u;
      sites.value = s;
      shifts.value = sh;
      pendingReviews.value = p;
      lastUpdatedAt.value = new Date();
    } catch (e) {
      coreError.value = e.message || 'Failed to load data.';
    } finally {
      loadingCore.value = false;
    }
  }

  function startPolling(ms = 45000) {
    stopPolling();
    refreshCore();
    pollTimer = setInterval(refreshCore, ms);
  }

  function stopPolling() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  function clear() {
    stopPolling();
    employees.value = [];
    sites.value = [];
    shifts.value = [];
    pendingReviews.value = [];
    lastUpdatedAt.value = null;
  }

  async function fetchAttendanceRange(from, to) {
    return api.get('/api/attendance', { from, to });
  }

  async function saveEmployee(payload, uid = null) {
    if (uid) await api.put(`/api/users/${uid}`, payload);
    else await api.post('/api/users', payload);
    await refreshCore();
  }

  async function resetDevice(uid) {
    await api.post(`/api/users/${uid}/reset-device`);
    await refreshCore();
  }

  async function resetFace(uid) {
    await api.post(`/api/users/${uid}/reset-face`);
    await refreshCore();
  }

  async function setPassword(uid, password) {
    await api.post(`/api/users/${uid}/password`, { password });
  }

  async function saveSite(payload, id = null) {
    if (id) await api.put(`/api/sites/${id}`, payload);
    else await api.post('/api/sites', payload);
    await refreshCore();
  }

  async function deleteSite(id) {
    await api.del(`/api/sites/${id}`);
    await refreshCore();
  }

  async function resolveMapUrl(url) {
    return api.post('/api/sites/resolve-map-url', { url });
  }

  async function saveShift(payload, id = null) {
    if (id) await api.put(`/api/shifts/${id}`, payload);
    else await api.post('/api/shifts', payload);
    await refreshCore();
  }

  async function deleteShift(id) {
    await api.del(`/api/shifts/${id}`);
    await refreshCore();
  }

  async function reviewAttendance(id, { decision, note }) {
    await api.post(`/api/attendance/${id}/review`, { decision, note: note || null });
    await refreshCore();
  }

  return {
    employees,
    sites,
    shifts,
    pendingReviews,
    loadingCore,
    coreError,
    lastUpdatedAt,
    refreshCore,
    startPolling,
    stopPolling,
    clear,
    fetchAttendanceRange,
    saveEmployee,
    resetDevice,
    resetFace,
    setPassword,
    saveSite,
    deleteSite,
    resolveMapUrl,
    saveShift,
    deleteShift,
    reviewAttendance,
  };
});

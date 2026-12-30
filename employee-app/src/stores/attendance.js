import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { api } from '../services/api.js';
import { useAuthStore } from './auth.js';

export const useAttendanceStore = defineStore('attendance', () => {
  const sites = ref([]);
  const shifts = ref([]);
  const todayRecord = ref(null);
  const todayDate = ref('');
  const loadingToday = ref(false);
  const todayError = ref('');
  let pollTimer = null;

  const myShift = computed(() => {
    const auth = useAuthStore();
    const id = todayRecord.value?.shiftId ?? auth.user?.shiftId;
    return shifts.value.find((s) => s.id === id) || null;
  });

  const mySites = computed(() => {
    const auth = useAuthStore();
    const ids = auth.user?.siteIds || [];
    if (!ids.length) return sites.value;
    return sites.value.filter((s) => ids.includes(s.id));
  });

  async function refreshCatalog() {
    try {
      const [s, sh] = await Promise.all([api.get('/api/sites'), api.get('/api/shifts')]);
      sites.value = s;
      shifts.value = sh;
    } catch {
      // handled per-screen
    }
  }

  async function refreshToday() {
    loadingToday.value = !todayDate.value;
    todayError.value = '';
    try {
      const res = await api.get('/api/attendance/today');
      todayDate.value = res.date;
      todayRecord.value = res.record;
    } catch (e) {
      todayError.value = e.message || 'Could not load today.';
    } finally {
      loadingToday.value = false;
    }
  }

  async function refreshAll() {
    await Promise.all([refreshCatalog(), refreshToday()]);
  }

  function startPolling(ms = 30000) {
    stopPolling();
    refreshAll();
    pollTimer = setInterval(refreshAll, ms);
  }

  function stopPolling() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  function clear() {
    stopPolling();
    sites.value = [];
    shifts.value = [];
    todayRecord.value = null;
    todayDate.value = '';
    todayError.value = '';
  }

  async function fetchMonth(year, monthIndex) {
    const pad = (n) => String(n).padStart(2, '0');
    const from = `${year}-${pad(monthIndex + 1)}-01`;
    const lastDay = new Date(year, monthIndex + 1, 0).getDate();
    const to = `${year}-${pad(monthIndex + 1)}-${pad(lastDay)}`;
    return api.get('/api/attendance', { from, to });
  }

  async function submitPunch({ lat, lng, accuracy, deviceId, embedding, blob, workBlobs = [] }) {
    const fields = { lat, lng, accuracy, mocked: false, deviceId };
    if (embedding) fields.embedding = JSON.stringify(embedding);
    const res = await api.postPhoto('/api/attendance/punch', {
      blob,
      filename: 'selfie.jpg',
      fields,
      extraFiles: workBlobs.map((b, i) => ({
        field: 'workPhotos',
        blob: b,
        filename: `work_${i + 1}.jpg`,
      })),
    });
    todayRecord.value = res.record;
    return res;
  }

  return {
    sites,
    shifts,
    todayRecord,
    todayDate,
    loadingToday,
    todayError,
    myShift,
    mySites,
    refreshCatalog,
    refreshToday,
    refreshAll,
    startPolling,
    stopPolling,
    clear,
    fetchMonth,
    submitPunch,
  };
});

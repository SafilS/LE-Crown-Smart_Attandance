import { ref, computed } from 'vue';

const STORAGE_KEY = 'sa_theme';
const preference = ref('system');
const systemDark = ref(false);
let initialised = false;

function applyTheme() {
  if (typeof document === 'undefined') return;
  const dark =
    preference.value === 'dark' || (preference.value === 'system' && systemDark.value);
  document.documentElement.classList.toggle('dark', dark);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#0C0E10' : '#F7F7F5');
}

export function initTheme() {
  if (initialised || typeof window === 'undefined') return;
  initialised = true;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') {
      preference.value = saved;
    }
  } catch {
    // ignore storage errors
  }
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  systemDark.value = mq.matches;
  mq.addEventListener?.('change', (e) => {
    systemDark.value = e.matches;
    applyTheme();
  });
  applyTheme();
}

export function setTheme(mode) {
  preference.value = mode === 'dark' || mode === 'light' ? mode : 'system';
  try {
    localStorage.setItem(STORAGE_KEY, preference.value);
  } catch {
    // ignore
  }
  applyTheme();
}

export function useTheme() {
  const isDark = computed(
    () => preference.value === 'dark' || (preference.value === 'system' && systemDark.value),
  );
  return {
    preference,
    isDark,
    setTheme,
  };
}

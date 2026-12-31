import { ref, computed } from 'vue';

const STORAGE_KEY = 'sa_theme';
const preference = ref('dark');
const systemDark = ref(true);
let initialised = false;

function applyTheme() {
  if (typeof document === 'undefined') return;
  const dark =
    preference.value === 'dark' || (preference.value === 'system' && systemDark.value);
  document.documentElement.classList.toggle('dark', dark);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#090A0C' : '#F6F4EF');
}

export function initTheme() {
  if (initialised || typeof window === 'undefined') return;
  initialised = true;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') {
      preference.value = saved;
    } else {
      preference.value = 'dark';
    }
  } catch {
    preference.value = 'dark';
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

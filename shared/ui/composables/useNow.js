import { ref, onBeforeUnmount } from 'vue';

export function useNow(intervalMs = 30000) {
  const now = ref(new Date());
  const timer = setInterval(() => {
    now.value = new Date();
  }, intervalMs);

  onBeforeUnmount(() => clearInterval(timer));
  return now;
}

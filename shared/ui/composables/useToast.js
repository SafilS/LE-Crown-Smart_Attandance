import { ref } from 'vue';

const toasts = ref([]);
let nextId = 1;

function dismiss(id) {
  toasts.value = toasts.value.filter((t) => t.id !== id);
}

function push({ message, tone = 'success', duration = 3500, actionLabel = '', onAction = null }) {
  const id = nextId++;
  toasts.value = [...toasts.value.slice(-2), { id, message, tone, actionLabel, onAction }];
  if (duration > 0) {
    setTimeout(() => dismiss(id), duration);
  }
  return id;
}

export function useToast() {
  return {
    toasts,
    dismiss,
    success: (message, opts = {}) => push({ message, tone: 'success', ...opts }),
    error: (message, opts = {}) => push({ message, tone: 'error', duration: 4800, ...opts }),
    info: (message, opts = {}) => push({ message, tone: 'info', ...opts }),
  };
}

import { ref } from 'vue';

const activeConfirm = ref(null);
let resolver = null;

export function confirmAction({
  title = 'Are you sure?',
  message = '',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
} = {}) {
  return new Promise((resolve) => {
    if (resolver) resolver(false);
    resolver = resolve;
    activeConfirm.value = { title, message, confirmLabel, cancelLabel, destructive };
  });
}

export function settleConfirm(result) {
  activeConfirm.value = null;
  if (resolver) {
    const fn = resolver;
    resolver = null;
    fn(Boolean(result));
  }
}

export function useConfirm() {
  return {
    activeConfirm,
    confirmAction,
    settleConfirm,
  };
}

<script setup>
import { ref, onMounted, onBeforeUnmount, nextTick } from 'vue';

const props = defineProps({
  open: { type: Boolean, default: true },
  maxWidthClass: { type: String, default: 'max-w-md' },
  labelledBy: { type: String, default: '' },
  ariaLabel: { type: String, default: 'Dialog' },
  closeOnBackdrop: { type: Boolean, default: true },
  closeOnEsc: { type: Boolean, default: true },
});

const emit = defineEmits(['close']);
const panelEl = ref(null);
let previousFocus = null;
let previousOverflow = '';

function getFocusable() {
  if (!panelEl.value) return [];
  return Array.from(
    panelEl.value.querySelectorAll(
      'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((el) => el.offsetParent !== null);
}

function onKeydown(e) {
  if (e.key === 'Escape' && props.closeOnEsc) {
    e.stopPropagation();
    emit('close');
    return;
  }
  if (e.key === 'Tab') {
    const items = getFocusable();
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
}

onMounted(async () => {
  previousFocus = document.activeElement;
  previousOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  document.addEventListener('keydown', onKeydown);
  await nextTick();
  const focusables = getFocusable();
  if (focusables.length) {
    const auto = panelEl.value?.querySelector('[autofocus]');
    (auto || focusables[0]).focus?.();
  } else {
    panelEl.value?.focus?.();
  }
});

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeydown);
  document.body.style.overflow = previousOverflow;
  if (previousFocus && typeof previousFocus.focus === 'function') {
    previousFocus.focus();
  }
});
</script>

<template>
  <Teleport to="body">
    <Transition name="sheet" appear>
      <div
        v-if="open"
        class="fixed inset-0 z-50 bg-black/68 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
        @click="closeOnBackdrop && emit('close')"
      >
        <div
          ref="panelEl"
          role="dialog"
          aria-modal="true"
          :aria-labelledby="labelledBy || undefined"
          :aria-label="!labelledBy ? ariaLabel : undefined"
          tabindex="-1"
          :class="[
            'sheet-panel bg-surface border border-line dark:border-white/10 rounded-t-[28px] sm:rounded-3xl w-full max-h-[92dvh] flex flex-col shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_32px_72px_-16px_rgba(0,0,0,0.62)] overflow-hidden outline-none',
            maxWidthClass,
          ]"
          @click.stop
        >
          <div class="flex justify-center pt-2.5 pb-1 sm:hidden shrink-0" aria-hidden="true">
            <div class="w-10 h-1 rounded-full bg-ink/20 dark:bg-accent-yellow/35" />
          </div>
          <slot />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

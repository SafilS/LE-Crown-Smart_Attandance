<script setup>
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-vue-next';
import { useToast } from '../composables/useToast.js';

const { toasts, dismiss } = useToast();

function runAction(t) {
  t.onAction?.();
  dismiss(t.id);
}
</script>

<template>
  <Teleport to="body">
    <div
      class="fixed bottom-22 lg:bottom-6 inset-x-4 z-[80] flex flex-col items-center gap-2 pointer-events-none"
      role="status"
      aria-live="polite"
    >
      <TransitionGroup name="sheet">
        <div
          v-for="t in toasts"
          :key="t.id"
          :class="[
            'pointer-events-auto max-w-sm w-full sm:w-auto px-4 py-3 rounded-2xl shadow-[0_14px_34px_-10px_rgba(0,0,0,0.45)] flex items-center gap-2.5 text-[13.5px] font-medium',
            t.tone === 'error'
              ? 'bg-danger-700 text-white'
              : 'bg-[#111315] dark:bg-[#F2F3F4] text-white dark:text-[#0C0E10]',
          ]"
        >
          <CheckCircle2 v-if="t.tone === 'success'" class="w-4 h-4 text-emerald-300 dark:text-emerald-700 shrink-0" :stroke-width="2" />
          <AlertCircle v-else-if="t.tone === 'error'" class="w-4 h-4 text-rose-200 shrink-0" :stroke-width="2" />
          <Info v-else class="w-4 h-4 text-sky-300 dark:text-sky-700 shrink-0" :stroke-width="2" />

          <span class="flex-1 leading-snug">{{ t.message }}</span>

          <button
            v-if="t.actionLabel && t.onAction"
            type="button"
            @click="runAction(t)"
            class="px-2.5 py-1 rounded-lg bg-white/15 dark:bg-black/10 text-[12px] font-semibold hover:bg-white/25 transition shrink-0"
          >
            {{ t.actionLabel }}
          </button>

          <button
            type="button"
            @click="dismiss(t.id)"
            class="p-1 rounded-full opacity-60 hover:opacity-100 transition shrink-0"
            aria-label="Dismiss notification"
          >
            <X class="w-3.5 h-3.5" />
          </button>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

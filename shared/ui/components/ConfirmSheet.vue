<script setup>
import BaseModal from './BaseModal.vue';
import { useConfirm } from '../composables/useConfirm.js';

const { activeConfirm, settleConfirm } = useConfirm();
</script>

<template>
  <BaseModal
    v-if="activeConfirm"
    max-width-class="max-w-sm"
    labelled-by="confirm-sheet-title"
    @close="settleConfirm(false)"
  >
    <div class="px-6 pt-4 pb-5 space-y-2">
      <h2 id="confirm-sheet-title" class="text-[19px] font-semibold tracking-[-0.025em] text-ink">
        {{ activeConfirm.title }}
      </h2>
      <p v-if="activeConfirm.message" class="text-[14px] text-ink-2 leading-relaxed">
        {{ activeConfirm.message }}
      </p>
    </div>

    <div class="px-6 py-4 border-t border-line flex items-center gap-2.5 safe-bottom">
      <button
        type="button"
        @click="settleConfirm(false)"
        class="btn-ghost flex-1 px-4 py-3 text-[14px]"
      >
        {{ activeConfirm.cancelLabel }}
      </button>
      <button
        type="button"
        @click="settleConfirm(true)"
        :class="[
          'flex-1 px-4 py-3 text-[14px]',
          activeConfirm.destructive ? 'btn-danger' : 'btn-obsidian',
        ]"
      >
        {{ activeConfirm.confirmLabel }}
      </button>
    </div>
  </BaseModal>
</template>

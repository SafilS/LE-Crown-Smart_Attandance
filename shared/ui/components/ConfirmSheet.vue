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
    <div class="px-6 pt-5 sm:pt-6 pb-5 space-y-2">
      <h2 id="confirm-sheet-title" class="font-display text-[24px] font-semibold tracking-[-0.01em] text-ink leading-tight">
        {{ activeConfirm.title }}
      </h2>
      <p v-if="activeConfirm.message" class="text-[14px] text-ink-2 leading-relaxed">
        {{ activeConfirm.message }}
      </p>
    </div>

    <div class="modal-footer flex items-center gap-2.5">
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
          activeConfirm.destructive ? 'btn-danger' : 'btn-primary',
        ]"
      >
        {{ activeConfirm.confirmLabel }}
      </button>
    </div>
  </BaseModal>
</template>

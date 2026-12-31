<script setup>
import { ref } from 'vue';
import { X, Sparkles } from 'lucide-vue-next';
import { BaseModal } from '@shared-ui';
import { useAdminStore } from '../stores/admin.js';

const props = defineProps({ employee: { type: Object, required: true } });
const emit = defineEmits(['close', 'saved']);
const admin = useAdminStore();

const password = ref('');
const busy = ref(false);
const error = ref('');

function suggest() {
  const raw = (props.employee.name || '').trim().split(/\s+/)[0].replace(/[^a-zA-Z]/g, '');
  const prefix = raw ? raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase() : 'Team';
  const digits = Math.floor(1000 + Math.random() * 9000);
  password.value = `${prefix}#${digits}!`;
  error.value = '';
}

async function save() {
  if (password.value.length < 8) {
    error.value = 'Use at least 8 characters.';
    return;
  }
  busy.value = true;
  error.value = '';
  try {
    await admin.setPassword(props.employee.uid, password.value);
    emit('saved', `Password updated for ${props.employee.name}.`);
    emit('close');
  } catch (e) {
    error.value = e.message || 'Could not update password.';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <BaseModal max-width-class="max-w-sm" labelled-by="pw-modal-title" @close="emit('close')">
    <form @submit.prevent="save" class="flex flex-col">
      <div class="px-6 pt-5 sm:pt-6 pb-2 flex items-center justify-between gap-2">
        <h2 id="pw-modal-title" class="font-display text-[25px] font-semibold tracking-[-0.01em] text-ink truncate leading-tight">
          Reset password
        </h2>
        <button
          type="button"
          class="h-10 w-10 rounded-full flex items-center justify-center text-ink-3 hover:text-ink hover:bg-recessed transition shrink-0"
          @click="emit('close')"
          aria-label="Close"
        >
          <X class="w-4 h-4" />
        </button>
      </div>
      <div class="px-6 pb-5 space-y-3">
        <div class="flex items-center justify-between gap-2">
          <p class="text-[13.5px] text-ink-2 truncate">
            For <span class="text-ink font-medium">{{ employee.name }}</span>
          </p>
          <button
            type="button"
            @click="suggest"
            class="inline-flex items-center gap-1 min-h-[36px] px-2 text-[12.5px] font-medium text-brand-500 dark:text-accent-yellow hover:underline shrink-0 transition"
          >
            <Sparkles class="w-3.5 h-3.5" />
            Suggest
          </button>
        </div>
        <input
          v-model="password"
          type="text"
          required
          minlength="8"
          autofocus
          placeholder="At least 8 characters"
          class="input-lux tabular-nums"
        />
        <p class="text-[12.5px] text-ink-3">They'll be signed out on other devices.</p>
        <p v-if="error" role="alert" class="text-[12.5px] text-danger-700 font-medium">{{ error }}</p>
      </div>
      <div class="modal-footer flex gap-2.5">
        <button type="button" @click="emit('close')" class="btn-ghost px-5 py-3 text-[14px]">
          Cancel
        </button>
        <button type="submit" :disabled="busy" class="btn-primary flex-1 py-3 text-[14px] disabled:opacity-50">
          {{ busy ? 'Saving…' : 'Update' }}
        </button>
      </div>
    </form>
  </BaseModal>
</template>

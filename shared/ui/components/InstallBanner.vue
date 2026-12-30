<script setup>
import { ref } from 'vue';
import { X } from 'lucide-vue-next';
import { canInstall, isInstalled, isIosSafari, promptInstall } from '../composables/pwaInstall.js';

defineProps({
  subtitle: { type: String, default: 'One tap from your phone for faster check-ins.' },
});

const dismissed = ref(false);
</script>

<template>
  <div
    v-if="!isInstalled && !dismissed && (canInstall || isIosSafari)"
    class="rounded-2xl bg-hero border border-white/10 px-4 py-3.5 flex items-center gap-3 shadow-[0_14px_30px_-14px_rgba(0,0,0,0.45)] text-white"
  >
    <div class="min-w-0 flex-1">
      <p class="text-[13px] font-medium leading-tight">Add to home screen</p>
      <p v-if="canInstall" class="text-[12px] text-white/70 mt-0.5 leading-snug">
        {{ subtitle }}
      </p>
      <p v-else class="text-[12px] text-white/70 mt-0.5 leading-snug">
        Tap <span class="text-white font-medium">Share</span>, then <span class="text-white font-medium">Add to Home Screen</span>.
      </p>
    </div>
    <button
      v-if="canInstall"
      type="button"
      @click="promptInstall"
      class="px-4 min-h-[36px] rounded-full bg-white text-[#111315] text-[12.5px] font-medium shrink-0 hover:bg-[#F1F0EC] active:scale-[0.97] transition"
    >
      Add
    </button>
    <button
      type="button"
      @click="dismissed = true"
      class="h-9 w-9 -mr-1.5 rounded-full flex items-center justify-center text-white/60 hover:text-white shrink-0 transition"
      aria-label="Dismiss install banner"
    >
      <X class="w-4 h-4" />
    </button>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { X } from 'lucide-vue-next';
import { canInstall, isInstalled, isIosSafari, promptInstall } from '../services/pwaInstall.js';

const dismissed = ref(false);
</script>

<template>
  <div
    v-if="!isInstalled && !dismissed && (canInstall || isIosSafari)"
    class="rounded-2xl bg-[#111315] px-4 py-3.5 flex items-center gap-3 shadow-[0_14px_30px_-14px_rgba(17,19,21,0.45)]"
  >
    <div class="min-w-0 flex-1">
      <p class="text-[13px] font-medium text-white leading-tight">Add to home screen</p>
      <p v-if="canInstall" class="text-[12px] text-white/60 mt-0.5 leading-snug">
        One tap from your phone for faster check-ins.
      </p>
      <p v-else class="text-[12px] text-white/60 mt-0.5 leading-snug">
        Tap <span class="text-white font-medium">Share</span>, then <span class="text-white font-medium">Add to Home Screen</span>.
      </p>
    </div>
    <button
      v-if="canInstall"
      @click="promptInstall"
      class="px-3.5 py-1.5 rounded-full bg-white text-[#111315] text-[12px] font-medium shrink-0 hover:bg-[#F1F0EC] active:scale-[0.97] transition"
    >
      Add
    </button>
    <button
      @click="dismissed = true"
      class="p-1.5 rounded-full text-white/45 hover:text-white shrink-0 transition"
      aria-label="Dismiss"
    >
      <X class="w-3.5 h-3.5" />
    </button>
  </div>
</template>

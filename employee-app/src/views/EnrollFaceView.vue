<script setup>
import { ref } from 'vue';
import { ScanFace, Camera, LogOut } from 'lucide-vue-next';
import { api } from '../services/api.js';
import { processSelfie } from '../services/faceService.js';
import { useAuthStore } from '../stores/auth.js';
import { useSignOut } from '../composables/useSignOut.js';
import LiveCamera from '../components/LiveCamera.vue';

const auth = useAuthStore();
const signOut = useSignOut();
const cameraOpen = ref(false);
const busy = ref(false);
const statusText = ref('');
const error = ref('');

async function onCapture(canvas) {
  cameraOpen.value = false;
  busy.value = true;
  error.value = '';
  statusText.value = 'Checking your photo…';
  try {
    const capture = await processSelfie(canvas);
    if (!capture.embedding) {
      throw new Error(capture.modelError || 'Face recognition model is missing.');
    }
    statusText.value = 'Saving your reference…';
    const updated = await api.postPhoto('/api/me/face', {
      blob: capture.blob,
      filename: 'face.jpg',
      fields: { embedding: JSON.stringify(capture.embedding) },
    });
    auth.user = updated;
  } catch (e) {
    error.value = e.message || 'Could not save your face. Please try again.';
  } finally {
    busy.value = false;
    statusText.value = '';
  }
}
</script>

<template>
  <LiveCamera v-if="cameraOpen" title="Set up face" @capture="onCapture" @cancel="cameraOpen = false" />

  <div v-else class="min-h-screen bg-canvas flex flex-col safe-top safe-bottom">
    <header class="h-14 px-5 flex items-center justify-between sticky top-0 z-20 bg-canvas/85 backdrop-blur-md">
      <h1 class="text-[15px] font-medium text-ink">Face setup</h1>
      <button
        @click="signOut"
        class="h-11 w-11 -mr-2 rounded-full flex items-center justify-center text-ink-2 hover:text-danger-700 hover:bg-danger-50 transition"
        aria-label="Sign out"
      >
        <LogOut class="w-4.5 h-4.5" :stroke-width="1.75" />
      </button>
    </header>

    <main class="flex-1 w-full max-w-sm mx-auto px-6 py-8 flex flex-col justify-center gap-8">
      <div class="text-center space-y-4">
        <div
          class="mx-auto h-17 w-17 rounded-[22px] bg-hero border border-accent-yellow/30 text-accent-yellow flex items-center justify-center shadow-3 relative overflow-hidden"
        >
          <div
            class="absolute inset-0 opacity-50"
            style="background: radial-gradient(circle at 50% 18%, rgb(250 204 21 / 0.45) 0%, transparent 68%)"
          />
          <ScanFace class="w-8 h-8 relative" :stroke-width="1.6" />
        </div>
        <div class="space-y-1.5">
          <h2 class="font-display text-[34px] font-semibold tracking-[-0.015em] text-ink leading-tight">One quick selfie.</h2>
          <p class="text-[14.5px] text-ink-2 max-w-xs mx-auto leading-relaxed">
            Just once, so future check-ins know it's you in seconds.
          </p>
        </div>
      </div>

      <div class="card-surface px-5 py-1 divide-y divide-line text-[14px] text-ink">
        <p class="py-3.5">1. Find soft, even light.</p>
        <p class="py-3.5">2. Look straight at the camera.</p>
        <p class="py-3.5">3. Keep your face clear of caps or glasses.</p>
      </div>

      <div v-if="busy" class="card-surface p-6 flex flex-col items-center gap-3">
        <div class="w-6 h-6 border-2 border-line border-t-brand-500 rounded-full animate-spin" />
        <p class="text-[14px] font-medium text-ink text-center">{{ statusText }}</p>
        <p class="text-[12.5px] text-ink-3 text-center leading-relaxed">
          The first scan saves a small model on your phone for instant future checks.
        </p>
      </div>

      <template v-else>
        <p
          v-if="error"
          role="alert"
          class="text-[13px] text-danger-700 bg-danger-50 rounded-xl px-4 py-3 text-center font-medium"
        >
          {{ error }}
        </p>
        <button @click="cameraOpen = true" class="btn-primary w-full rounded-full py-4 text-[15px]">
          <Camera class="w-4 h-4" />
          Take selfie
        </button>
      </template>
    </main>
  </div>
</template>

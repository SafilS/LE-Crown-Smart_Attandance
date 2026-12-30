<script setup>
import { ref, onMounted } from 'vue';
import { BrandLogo } from '@shared-ui';

const SPLASH_KEY = 'lc_splash_shown';
const visible = ref(false);

onMounted(() => {
  try {
    if (sessionStorage.getItem(SPLASH_KEY)) return;
    sessionStorage.setItem(SPLASH_KEY, '1');
  } catch {
    // show briefly even if sessionStorage is unavailable
  }
  visible.value = true;
  setTimeout(() => {
    visible.value = false;
  }, 1250);
});
</script>

<template>
  <Transition name="splash-fade">
    <div
      v-if="visible"
      class="fixed inset-0 z-[100] bg-[#0C0E10] flex flex-col items-center justify-center px-6 text-center safe-top safe-bottom"
      role="status"
      aria-label="Loading LE-Crown Interiors"
    >
      <div
        aria-hidden="true"
        class="pointer-events-none absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[360px] h-[360px] rounded-full opacity-30 blur-3xl"
        style="background: radial-gradient(circle, #FACC15 0%, rgba(14,83,72,0.28) 55%, transparent 72%)"
      />
      <div class="relative flex flex-col items-center gap-5 splash-rise">
        <BrandLogo size="lg" :show-wordmark="true" :stacked="true" :dark="true" />
        <div class="w-24 h-[2px] rounded-full bg-white/10 overflow-hidden">
          <div class="h-full bg-accent-yellow splash-bar rounded-full" />
        </div>
        <p class="text-[11.5px] tracking-[0.16em] uppercase text-white/50 font-medium">
          Verified Attendance
        </p>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.splash-fade-leave-active {
  transition: opacity 420ms cubic-bezier(0.22, 1, 0.36, 1);
}
.splash-fade-leave-to {
  opacity: 0;
}
.splash-rise {
  animation: lc-rise 520ms cubic-bezier(0.22, 1, 0.36, 1) both;
}
.splash-bar {
  width: 100%;
  transform-origin: left center;
  animation: lc-bar 1100ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
}
@keyframes lc-rise {
  from {
    opacity: 0;
    transform: translateY(14px) scale(0.96);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}
@keyframes lc-bar {
  from {
    transform: scaleX(0);
  }
  to {
    transform: scaleX(1);
  }
}
</style>

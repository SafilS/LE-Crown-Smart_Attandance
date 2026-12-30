<script setup>
defineProps({
  showWordmark: { type: Boolean, default: false },
  subtitle: { type: String, default: '' },
  size: { type: String, default: 'md' }, // sm | md | lg
});

const sizes = {
  sm: 'h-8 w-8 rounded-[10px]',
  md: 'h-12 w-12 rounded-[15px]',
  lg: 'h-14 w-14 rounded-[18px]',
};
const svgSizes = {
  sm: 'w-4.5 h-4.5',
  md: 'w-6 h-6',
  lg: 'w-7 h-7',
};
</script>

<template>
  <div class="inline-flex items-center gap-3">
    <div
      :class="[
        'bg-[#111315] dark:bg-[#1D2429] text-white flex items-center justify-center shrink-0 relative overflow-hidden shadow-[0_12px_24px_-12px_rgba(17,19,21,0.5)]',
        sizes[size] || sizes.md,
      ]"
      aria-hidden="true"
    >
      <div
        class="absolute inset-0 opacity-35"
        style="background: radial-gradient(circle at 82% 16%, #FACC15 0%, transparent 64%)"
      />
      <!-- Original precision attendance ring mark -->
      <svg :class="['relative', svgSizes[size] || svgSizes.md]" viewBox="0 0 28 28" fill="none">
        <path
          d="M21.5 14a7.5 7.5 0 1 1-2.2-5.3"
          stroke="currentColor"
          stroke-width="2.2"
          stroke-linecap="round"
        />
        <path
          d="M11 14.4l2.4 2.4 6.1-6.5"
          stroke="#FDE047"
          stroke-width="2.3"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </div>

    <div v-if="showWordmark" class="min-w-0 text-left">
      <p class="text-[14px] font-semibold tracking-[-0.025em] text-ink leading-tight truncate">
        Presenz
      </p>
      <p v-if="subtitle" class="text-[11.5px] text-ink-3 leading-tight truncate mt-0.5">
        {{ subtitle }}
      </p>
    </div>
  </div>
</template>

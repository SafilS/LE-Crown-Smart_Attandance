<script setup>
defineProps({
  showWordmark: { type: Boolean, default: false },
  stacked: { type: Boolean, default: false },
  dark: { type: Boolean, default: false },
  subtitle: { type: String, default: '' },
  size: { type: String, default: 'md' }, // sm | md | lg
});

const sizes = {
  sm: 'h-8 w-8 rounded-[10px]',
  md: 'h-12 w-12 rounded-[15px]',
  lg: 'h-16 w-16 rounded-[20px]',
};
const svgSizes = {
  sm: 'w-5 h-5',
  md: 'w-7 h-7',
  lg: 'w-9 h-9',
};
</script>

<template>
  <div :class="['inline-flex items-center', stacked ? 'flex-col gap-3 text-center' : 'gap-3 text-left']">
    <div
      :class="[
        'bg-[#111315] border border-[#FDE047]/22 flex items-center justify-center shrink-0 relative overflow-hidden shadow-[0_14px_28px_-14px_rgba(17,19,21,0.65)]',
        sizes[size] || sizes.md,
      ]"
      aria-hidden="true"
    >
      <div
        class="absolute inset-0 opacity-45"
        style="background: radial-gradient(circle at 50% 18%, rgb(250 204 21 / 0.42) 0%, transparent 66%)"
      />
      <!-- Architectural Crown Emblem for LE-Crown Interiors -->
      <svg :class="['relative', svgSizes[size] || svgSizes.md]" viewBox="0 0 36 36" fill="none">
        <!-- Center jewel -->
        <circle cx="18" cy="8.5" r="1.9" fill="#FDE047" />
        <!-- Architectural 3-peak crown outline -->
        <path
          d="M7.5 23.2L6.2 13.5L13.2 18.6L18 11.4L22.8 18.6L29.8 13.5L28.5 23.2H7.5Z"
          stroke="#FDE047"
          stroke-width="2.1"
          stroke-linejoin="round"
          fill="rgba(253, 224, 71, 0.14)"
        />
        <!-- Side crown pearl points -->
        <circle cx="6.2" cy="12.2" r="1.35" fill="#FACC15" />
        <circle cx="29.8" cy="12.2" r="1.35" fill="#FACC15" />
        <!-- Architectural plinth / base bar -->
        <path
          d="M8.5 26.8H27.5"
          stroke="#FDE047"
          stroke-width="2.2"
          stroke-linecap="round"
        />
      </svg>
    </div>

    <div v-if="showWordmark" class="min-w-0">
      <p
        :class="[
          'font-display font-semibold tracking-[0.01em] leading-none truncate',
          size === 'lg' ? 'text-[30px]' : size === 'md' ? 'text-[22px]' : 'text-[18px]',
          dark ? 'text-white' : 'text-ink',
        ]"
      >
        LE-Crown
      </p>
      <p
        :class="[
          'uppercase font-semibold leading-none truncate',
          size === 'lg'
            ? 'text-[10.5px] tracking-[0.3em] mt-1.5 text-brand-500 dark:text-accent-yellow'
            : 'text-[9px] tracking-[0.25em] mt-0.5 text-brand-500 dark:text-accent-yellow',
          dark ? '!text-accent-yellow' : '',
        ]"
      >
        Interiors
      </p>
      <p
        v-if="subtitle"
        :class="[
          'text-[11px] leading-tight truncate mt-1',
          dark ? 'text-white/55' : 'text-ink-3',
        ]"
      >
        {{ subtitle }}
      </p>
    </div>
  </div>
</template>

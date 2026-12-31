<script setup>
defineProps({
  kind: { type: String, default: 'default' }, // review | team | sites | shifts | history
  title: { type: String, required: true },
  message: { type: String, default: '' },
});
</script>

<template>
  <div class="card-surface px-6 py-14 text-center space-y-4">
    <!-- Lightweight geometric SVG illustrations -->
    <div class="mx-auto w-20 h-20 flex items-center justify-center" aria-hidden="true">
      <svg v-if="kind === 'review'" viewBox="0 0 80 80" fill="none" class="w-20 h-20">
        <circle cx="40" cy="40" r="32" class="fill-success-50" />
        <circle cx="40" cy="40" r="20" class="fill-surface stroke-success-500/30" stroke-width="1.5" />
        <path d="M31.5 40.5l5.5 5.5 11.5-12" class="stroke-success-500" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
      </svg>

      <svg v-else-if="kind === 'sites'" viewBox="0 0 80 80" fill="none" class="w-20 h-20">
        <circle cx="40" cy="40" r="32" class="fill-brand-50" />
        <circle cx="40" cy="46" r="14" class="stroke-brand-500/35" stroke-width="1.5" stroke-dasharray="3 3" />
        <path d="M40 21c-6.6 0-12 5.2-12 11.6 0 8.5 12 20.4 12 20.4s12-11.9 12-20.4C52 26.2 46.6 21 40 21z" class="fill-surface stroke-brand-500" stroke-width="2" />
        <circle cx="40" cy="32.5" r="4" class="fill-brand-500" />
      </svg>

      <svg v-else-if="kind === 'shifts'" viewBox="0 0 80 80" fill="none" class="w-20 h-20">
        <circle cx="40" cy="40" r="32" class="fill-recessed" />
        <circle cx="40" cy="40" r="20" class="fill-surface stroke-ink-3/30" stroke-width="2" />
        <path d="M40 29v11l7 5" class="stroke-brand-500" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
      </svg>

      <svg v-else-if="kind === 'history'" viewBox="0 0 80 80" fill="none" class="w-20 h-20">
        <circle cx="40" cy="40" r="32" class="fill-recessed" />
        <rect x="21" y="24" width="38" height="34" rx="7" class="fill-surface stroke-ink-3/35" stroke-width="2" />
        <path d="M21 34h38" class="stroke-ink-3/30" stroke-width="2" />
        <rect x="29" y="41" width="6" height="6" rx="1.5" class="fill-brand-500/40" />
        <rect x="37" y="41" width="6" height="6" rx="1.5" class="fill-success-500/60" />
        <rect x="45" y="41" width="6" height="6" rx="1.5" class="fill-recessed" />
      </svg>

      <svg v-else viewBox="0 0 80 80" fill="none" class="w-20 h-20">
        <circle cx="40" cy="40" r="32" class="fill-recessed" />
        <circle cx="40" cy="33" r="9" class="fill-surface stroke-ink-3/40" stroke-width="2" />
        <path d="M24 55c1.8-7.5 8.2-11.5 16-11.5s14.2 4 16 11.5" class="stroke-ink-3/40" stroke-width="2" stroke-linecap="round" />
      </svg>
    </div>

    <div class="space-y-1.5">
      <h2 class="font-display text-[24px] font-semibold tracking-[-0.01em] text-ink">{{ title }}</h2>
      <p v-if="message" class="text-[14px] text-ink-2 max-w-xs mx-auto leading-relaxed">
        {{ message }}
      </p>
    </div>

    <div v-if="$slots.action" class="pt-1">
      <slot name="action" />
    </div>
  </div>
</template>

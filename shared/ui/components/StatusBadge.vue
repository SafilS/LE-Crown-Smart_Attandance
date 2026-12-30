<script setup>
import { DayStatusLabels } from '@shared';

defineProps({
  status: { type: String, required: true },
});

const styles = {
  present: {
    pill: 'bg-success-50 text-success-700',
    dot: 'bg-success-500',
    pulse: false,
  },
  inProgress: {
    pill: 'bg-brand-50 text-brand-500',
    dot: 'bg-brand-500',
    pulse: true,
  },
  late: {
    pill: 'bg-warn-50 text-warn-700',
    dot: 'bg-warn-500',
    pulse: false,
  },
  halfDay: {
    pill: 'bg-warn-50 text-warn-700',
    dot: 'bg-warn-500',
    pulse: false,
  },
  absent: {
    pill: 'bg-danger-50 text-danger-700',
    dot: 'bg-danger-500',
    pulse: false,
  },
  weeklyOff: {
    pill: 'bg-recessed text-ink-2',
    dot: 'bg-ink-3',
    pulse: false,
  },
};
</script>

<template>
  <span
    :class="[
      'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] font-medium whitespace-nowrap',
      (styles[status] || styles.weeklyOff).pill,
    ]"
  >
    <span class="relative flex h-1.5 w-1.5 shrink-0" aria-hidden="true">
      <span
        v-if="(styles[status] || styles.weeklyOff).pulse"
        class="animate-ping absolute inline-flex h-full w-full rounded-full opacity-55 bg-brand-500"
      />
      <span
        :class="[
          'relative inline-flex rounded-full h-1.5 w-1.5',
          (styles[status] || styles.weeklyOff).dot,
        ]"
      />
    </span>
    {{ DayStatusLabels[status] || status }}
  </span>
</template>

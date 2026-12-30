<script setup>
import { DayStatusLabels } from '@shared';

defineProps({
  status: { type: String, required: true },
});

const styles = {
  present: {
    pill: 'bg-[#ECFDF5] text-[#047857]',
    dot: 'bg-[#059669]',
    pulse: false,
  },
  inProgress: {
    pill: 'bg-[#F0FDFA] text-[#0E5348]',
    dot: 'bg-[#0E5348]',
    pulse: true,
  },
  late: {
    pill: 'bg-[#FFFBEB] text-[#B45309]',
    dot: 'bg-[#D97706]',
    pulse: false,
  },
  halfDay: {
    pill: 'bg-[#FFF7ED] text-[#C2410C]',
    dot: 'bg-[#EA580C]',
    pulse: false,
  },
  absent: {
    pill: 'bg-[#FFF1F2] text-[#BE123C]',
    dot: 'bg-[#E11D48]',
    pulse: false,
  },
  weeklyOff: {
    pill: 'bg-[#F1F0EC] text-[#666A73]',
    dot: 'bg-[#989DA6]',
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
    <span class="relative flex h-1.5 w-1.5 shrink-0">
      <span
        v-if="(styles[status] || styles.weeklyOff).pulse"
        class="animate-ping absolute inline-flex h-full w-full rounded-full opacity-55 bg-[#0E5348]"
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

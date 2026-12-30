<script setup>
defineProps({
  label: { type: String, required: true },
  value: { type: [String, Number], required: true },
  sub: { type: String, default: '' },
  color: { type: String, default: 'teal' },
});

const colorClasses = {
  green: 'bg-[#ECFDF5] border-[#A7F3D0]/80 text-[#047857]',
  orange: 'bg-[#FFFBEB] border-[#FDE68A]/80 text-[#B45309]',
  red: 'bg-[#FFF1F2] border-[#FECDD3]/80 text-[#BE123C]',
  purple: 'bg-[#F5F3FF] border-[#DDD6FE]/80 text-[#6D28D9]',
  teal: 'bg-[#F0FDFA] border-[#99F6E4]/80 text-[#0F5A4E]',
  indigo: 'bg-[#F2F0EB] border-[#E2DFD7] text-[#14171B]',
};
</script>

<template>
  <div class="card-surface rounded-2xl p-3.5 sm:p-4 flex items-center gap-3 min-w-0 transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_-14px_rgba(20,23,27,0.14)]">
    <div :class="['h-10 w-10 sm:h-11 sm:w-11 rounded-xl border flex items-center justify-center shrink-0', colorClasses[color] || colorClasses.teal]">
      <slot name="icon" />
    </div>
    <div class="min-w-0 flex-1">
      <p class="text-[20px] sm:text-[22px] font-bold tracking-[-0.03em] text-[#14171B] leading-tight tabular-nums truncate">
        {{ value }}
      </p>
      <p class="text-[11.5px] font-medium text-[#5F6570] truncate mt-0.5">{{ label }}</p>
      <p v-if="sub" class="text-[10.5px] text-[#878C96] truncate">{{ sub }}</p>
    </div>
  </div>
</template>

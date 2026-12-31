<script setup>
const props = defineProps({
  modelValue: { type: [String, Number, Boolean], required: true },
  options: { type: Array, required: true }, // [{ value, label }]
  ariaLabel: { type: String, default: 'View options' },
  fullWidth: { type: Boolean, default: true },
  compact: { type: Boolean, default: false },
});

const emit = defineEmits(['update:modelValue']);

function onKeydown(e, idx) {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
  e.preventDefault();
  const dir = e.key === 'ArrowRight' ? 1 : -1;
  const nextIdx = (idx + dir + props.options.length) % props.options.length;
  emit('update:modelValue', props.options[nextIdx].value);
  const siblings = e.currentTarget.parentElement?.querySelectorAll('[role="tab"]');
  siblings?.[nextIdx]?.focus();
}
</script>

<template>
  <div
    role="tablist"
    :aria-label="ariaLabel"
    :class="[
      'bg-recessed rounded-2xl p-1',
      fullWidth ? 'grid' : 'inline-flex',
    ]"
    :style="fullWidth ? { gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` } : undefined"
  >
    <button
      v-for="(opt, idx) in options"
      :key="String(opt.value)"
      type="button"
      role="tab"
      :aria-selected="modelValue === opt.value"
      :tabindex="modelValue === opt.value ? 0 : -1"
      @click="emit('update:modelValue', opt.value)"
      @keydown="onKeydown($event, idx)"
      :class="[
        'rounded-xl text-[13px] font-medium transition-[background-color,color,box-shadow,border-color] duration-200 whitespace-nowrap',
        compact ? 'px-3 min-h-[36px]' : 'px-3.5 min-h-[44px] sm:min-h-[38px]',
        modelValue === opt.value
          ? 'bg-surface text-ink dark:text-accent-yellow dark:border dark:border-accent-yellow/20 shadow-[0_2px_10px_-2px_rgba(0,0,0,0.22)]'
          : 'text-ink-2 hover:text-ink',
      ]"
    >
      {{ opt.label }}
    </button>
  </div>
</template>

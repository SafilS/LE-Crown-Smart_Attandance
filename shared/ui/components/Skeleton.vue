<script setup>
defineProps({
  className: { type: String, default: 'h-4 w-full rounded-lg' },
});
</script>

<template>
  <div :class="['skeleton-shimmer', className]" aria-hidden="true" />
</template>

<script setup>
import { ref, watch } from 'vue';
import { ImageOff, X } from 'lucide-vue-next';

const props = defineProps({
  src: { type: String, default: null },
  alt: { type: String, default: 'Selfie' },
  sizeClass: { type: String, default: 'w-10 h-10' },
});

const failed = ref(false);
const open = ref(false);

watch(() => props.src, () => {
  failed.value = false;
});
</script>

<template>
  <div
    v-if="!src || failed"
    :class="[sizeClass, 'rounded-xl bg-recessed border border-line flex items-center justify-center text-ink-3 shrink-0']"
  >
    <ImageOff class="w-4 h-4" />
  </div>
  <template v-else>
    <button
      type="button"
      @click.stop="open = true"
      :aria-label="`Preview ${alt} photo`"
      :class="[sizeClass, 'rounded-xl overflow-hidden border border-line bg-recessed hover:border-brand-500 shadow-1 transition shrink-0 block cursor-zoom-in']"
    >
      <img :src="src" :alt="alt" class="w-full h-full object-cover" @error="failed = true" />
    </button>
    <Teleport to="body">
      <Transition name="sheet">
        <div
          v-if="open"
          role="dialog"
          aria-modal="true"
          :aria-label="alt"
          class="fixed inset-0 z-[100] bg-black/85 backdrop-blur-md flex items-center justify-center p-5"
          @click="open = false"
        >
          <button
            class="absolute top-5 right-5 h-11 w-11 rounded-full bg-white/15 border border-white/20 text-white hover:bg-white/25 flex items-center justify-center transition safe-top"
            @click="open = false"
            aria-label="Close preview"
          >
            <X class="w-5 h-5" />
          </button>
          <img
            :src="src"
            :alt="alt"
            class="sheet-panel max-w-full max-h-[86vh] rounded-3xl shadow-2xl border border-white/15 object-contain"
            @click.stop
          />
        </div>
      </Transition>
    </Teleport>
  </template>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { RotateCcw, SwitchCamera, X } from 'lucide-vue-next';

const props = defineProps({
  title: { type: String, default: 'Take selfie' },
  mode: { type: String, default: 'selfie' }, // 'selfie' | 'work'
  subtitle: { type: String, default: '' },
});
const emit = defineEmits(['capture', 'cancel']);

const videoEl = ref(null);
const error = ref('');
const starting = ref(true);
const facingMode = ref(props.mode === 'work' ? 'environment' : 'user');
let stream = null;

const isMirrored = computed(() => facingMode.value === 'user');
const hintText = computed(() => {
  if (props.subtitle) return props.subtitle;
  return props.mode === 'work'
    ? 'Capture a live photo of your work'
    : 'Align your face inside the oval';
});

function stopCamera() {
  if (stream) {
    for (const track of stream.getTracks()) track.stop();
    stream = null;
  }
}

async function startCamera() {
  stopCamera();
  starting.value = true;
  error.value = '';
  try {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Live camera is not supported in this browser. Open via HTTPS or localhost.');
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode.value },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
    } catch (firstErr) {
      if (
        facingMode.value === 'environment' &&
        (firstErr.name === 'OverconstrainedError' || firstErr.name === 'NotFoundError')
      ) {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      } else {
        throw firstErr;
      }
    }
    if (videoEl.value) {
      videoEl.value.srcObject = stream;
      await videoEl.value.play();
    }
  } catch (e) {
    error.value =
      e.name === 'NotAllowedError'
        ? 'Camera permission denied. Allow camera access in browser settings and retry.'
        : e.message || 'Could not start the camera.';
  } finally {
    starting.value = false;
  }
}

function toggleCamera() {
  if (starting.value) return;
  facingMode.value = facingMode.value === 'environment' ? 'user' : 'environment';
  startCamera();
}

function capture() {
  const video = videoEl.value;
  if (!video || !video.videoWidth || !video.videoHeight) return;
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const ctx = canvas.getContext('2d');
  // Capture un-mirrored frame for accurate orientation matching.
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  stopCamera();
  emit('capture', canvas);
}

watch(
  () => props.mode,
  (nextMode) => {
    facingMode.value = nextMode === 'work' ? 'environment' : 'user';
    startCamera();
  },
);

onMounted(startCamera);
onBeforeUnmount(stopCamera);
</script>

<template>
  <div class="fixed inset-0 z-50 bg-[#090B0E] flex flex-col safe-top safe-bottom">
    <header class="absolute top-0 inset-x-0 z-20 px-4 pt-4 pb-3 flex items-center justify-between gap-2 safe-top pointer-events-none">
      <div class="pointer-events-auto px-3.5 py-1.5 rounded-full bg-black/45 backdrop-blur-md border border-white/15">
        <h2 class="text-[13px] font-semibold text-accent-yellow tracking-[-0.01em]">{{ props.title }}</h2>
      </div>
      <div class="pointer-events-auto flex items-center gap-2">
        <button
          v-if="props.mode === 'work'"
          type="button"
          @click="toggleCamera"
          class="h-9 px-3 rounded-full bg-black/45 backdrop-blur-md border border-white/15 flex items-center gap-1.5 text-[12px] font-medium text-white/90 hover:bg-black/65 active:scale-95 transition"
          aria-label="Switch camera"
        >
          <SwitchCamera class="w-4 h-4" />
          <span class="hidden sm:inline">Flip</span>
        </button>
        <button
          type="button"
          @click="() => { stopCamera(); emit('cancel'); }"
          class="h-9 w-9 rounded-full bg-black/45 backdrop-blur-md border border-white/15 flex items-center justify-center text-white/90 hover:bg-black/65 active:scale-95 transition"
          aria-label="Close camera"
        >
          <X class="w-4 h-4" />
        </button>
      </div>
    </header>

    <div class="flex-1 relative flex items-center justify-center overflow-hidden bg-[#090B0E]">
      <video
        ref="videoEl"
        autoplay
        playsinline
        muted
        :class="['w-full h-full object-cover', isMirrored ? '-scale-x-100' : '']"
      />

      <!-- Luminous oval guide for selfie mode -->
      <div
        v-if="!error && !starting && props.mode !== 'work'"
        class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-6"
      >
        <div
          class="w-60 h-80 sm:w-72 sm:h-96 rounded-[50%] border border-white/80 shadow-[0_0_0_9999px_rgba(9,11,14,0.48),0_0_40px_rgba(255,255,255,0.12)_inset]"
        />
        <p class="px-4 py-1.5 rounded-full bg-black/50 backdrop-blur-md border border-white/15 text-[12px] text-white/90 font-medium tracking-[-0.01em]">
          {{ hintText }}
        </p>
      </div>

      <!-- Clean corner-bracket frame for live work photo mode -->
      <div
        v-else-if="!error && !starting && props.mode === 'work'"
        class="pointer-events-none absolute inset-0 flex flex-col items-center justify-between py-20 px-6"
      >
        <div class="w-full max-w-sm flex-1 relative my-2">
          <span class="absolute top-0 left-0 w-7 h-7 border-t-2 border-l-2 border-accent-yellow/90 rounded-tl-xl" />
          <span class="absolute top-0 right-0 w-7 h-7 border-t-2 border-r-2 border-accent-yellow/90 rounded-tr-xl" />
          <span class="absolute bottom-0 left-0 w-7 h-7 border-b-2 border-l-2 border-accent-yellow/90 rounded-bl-xl" />
          <span class="absolute bottom-0 right-0 w-7 h-7 border-b-2 border-r-2 border-accent-yellow/90 rounded-br-xl" />
        </div>
        <p class="px-4 py-1.5 rounded-full bg-black/50 backdrop-blur-md border border-white/15 text-[12px] text-white/90 font-medium tracking-[-0.01em] text-center">
          {{ hintText }}
        </p>
      </div>

      <div v-if="starting" class="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#090B0E]">
        <div class="w-7 h-7 border-[2.5px] border-white/20 border-t-white rounded-full animate-spin" />
        <p class="text-[13px] text-white/65 font-medium">
          {{ facingMode === 'environment' ? 'Starting rear camera…' : 'Starting front camera…' }}
        </p>
      </div>

      <div v-if="error" class="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#090B0E] gap-4">
        <div class="h-12 w-12 rounded-2xl bg-rose-500/15 border border-rose-400/25 flex items-center justify-center text-rose-300">
          <RotateCcw class="w-5 h-5" />
        </div>
        <p class="text-sm text-white/80 max-w-xs leading-relaxed">{{ error }}</p>
        <button
          type="button"
          @click="startCamera"
          class="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-[#14171B] text-sm font-semibold active:scale-95 transition"
        >
          <RotateCcw class="w-4 h-4" /> Retry camera
        </button>
      </div>
    </div>

    <footer class="h-32 flex flex-col items-center justify-center gap-2 bg-[#090B0E] border-t border-white/5">
      <button
        type="button"
        :disabled="starting || Boolean(error)"
        @click="capture"
        class="group h-[74px] w-[74px] rounded-full p-[4px] border-[3px] border-white/90 flex items-center justify-center active:scale-90 transition duration-150 disabled:opacity-35"
        :aria-label="props.mode === 'work' ? 'Capture work photo' : 'Capture selfie'"
      >
        <span class="w-full h-full rounded-full bg-white group-hover:bg-[#F2F0EB] transition shadow-[0_0_24px_rgba(255,255,255,0.2)]" />
      </button>
      <p class="text-[11px] font-medium text-accent-yellow/80 tracking-[0.06em] uppercase">Live capture only</p>
    </footer>
  </div>
</template>

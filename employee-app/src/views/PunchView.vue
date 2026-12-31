<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { useRouter } from 'vue-router';
import {
  ArrowLeft,
  MapPinCheck,
  AlertCircle,
  Camera,
  RotateCcw,
  Check,
  ShieldCheck,
} from 'lucide-vue-next';
import { flagReasonLabel, formatTime, nearestSite } from '@shared';
import { useAuthStore } from '../stores/auth.js';
import { useAttendanceStore } from '../stores/attendance.js';
import { getCurrentPosition } from '../services/locationService.js';
import { FaceError, processSelfie } from '../services/faceService.js';
import LiveCamera from '../components/LiveCamera.vue';

const MAX_GPS_ACCURACY_METERS = 50;
const WORK_PHOTO_COUNT = 4;

const router = useRouter();
const auth = useAuthStore();
const attendance = useAttendanceStore();

const isCheckIn = computed(() => !attendance.todayRecord);
const step = ref('locating'); // locating | located | preview | processing | work_photos | uploading | done | failed
const error = ref('');
const selfieError = ref('');
const workError = ref('');
const locationCheck = ref(null);
const capturedCanvas = ref(null);
const previewUrl = ref('');
const selfieCapture = ref(null);
const workPhotos = ref([null, null, null, null]);
const activeWorkSlot = ref(0);
const cameraOpen = ref(false);
const cameraMode = ref('selfie'); // 'selfie' | 'work'
const resultPunch = ref(null);
const punchKind = ref('in');

const capturedWorkCount = computed(() => workPhotos.value.filter(Boolean).length);
const nextEmptySlot = computed(() => {
  const idx = workPhotos.value.findIndex((p) => !p);
  return idx === -1 ? 0 : idx;
});

const cameraTitle = computed(() => {
  if (cameraMode.value === 'work') {
    return `Work photo ${activeWorkSlot.value + 1} of ${WORK_PHOTO_COUNT}`;
  }
  return isCheckIn.value ? 'Check-in selfie' : 'Check-out selfie';
});

const cameraSubtitle = computed(() => {
  if (cameraMode.value === 'work') {
    return isCheckIn.value
      ? 'Show your work starting (live photo)'
      : 'Show your completed work (live photo)';
  }
  return 'Align your face inside the oval';
});

const stageIndex = computed(() => {
  if (step.value === 'done' || step.value === 'uploading') return 3;
  if (step.value === 'work_photos') return 2;
  if (['located', 'preview', 'processing'].includes(step.value)) return 1;
  return 0;
});

function revokeWorkPhoto(index) {
  const current = workPhotos.value[index];
  if (current?.previewUrl) URL.revokeObjectURL(current.previewUrl);
}

function revokeAllWorkPhotos() {
  for (let i = 0; i < workPhotos.value.length; i++) revokeWorkPhoto(i);
}

async function compressCanvasToJpeg(canvas, maxEdge = 1280, quality = 0.82) {
  let target = canvas;
  const { width, height } = canvas;
  const longest = Math.max(width, height);
  if (longest > maxEdge) {
    const scale = maxEdge / longest;
    const resized = document.createElement('canvas');
    resized.width = Math.max(1, Math.round(width * scale));
    resized.height = Math.max(1, Math.round(height * scale));
    const ctx = resized.getContext('2d');
    ctx.drawImage(canvas, 0, 0, resized.width, resized.height);
    target = resized;
  }
  return new Promise((resolve, reject) => {
    target.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Could not encode captured photo.'));
      },
      'image/jpeg',
      quality,
    );
  });
}

async function locate() {
  step.value = 'locating';
  error.value = '';
  selfieError.value = '';
  workError.value = '';
  try {
    if (!attendance.sites.length) await attendance.refreshCatalog();
    const pos = await getCurrentPosition();
    const assigned = attendance.mySites;
    const match = nearestSite(pos.lat, pos.lng, assigned);
    if (!match) {
      throw new Error('No work site is set up for your account yet. Check with your admin.');
    }
    if (!match.inside) {
      throw new Error(
        `You're ${Math.round(match.distance)} m from ${match.site.name}. Move within ${Math.round(match.site.radiusMeters)} m to continue.`,
      );
    }
    locationCheck.value = { pos, match };
    step.value = 'located';
  } catch (e) {
    error.value = e.message || 'Could not confirm your location.';
    step.value = 'failed';
  }
}

function openSelfieCamera() {
  cameraMode.value = 'selfie';
  cameraOpen.value = true;
}

function openWorkCamera(slotIndex) {
  workError.value = '';
  activeWorkSlot.value = slotIndex;
  cameraMode.value = 'work';
  cameraOpen.value = true;
}

async function onCapture(canvas) {
  cameraOpen.value = false;
  if (cameraMode.value === 'work') {
    try {
      const blob = await compressCanvasToJpeg(canvas, 1280, 0.82);
      const idx = activeWorkSlot.value;
      revokeWorkPhoto(idx);
      const next = [...workPhotos.value];
      next[idx] = { blob, previewUrl: URL.createObjectURL(blob) };
      workPhotos.value = next;
      workError.value = '';
      step.value = 'work_photos';
    } catch (e) {
      workError.value = e.message || 'Could not save captured photo. Try again.';
      step.value = 'work_photos';
    }
    return;
  }

  selfieError.value = '';
  capturedCanvas.value = canvas;
  previewUrl.value = canvas.toDataURL('image/jpeg', 0.85);
  step.value = 'preview';
}

function retakePhoto() {
  capturedCanvas.value = null;
  previewUrl.value = '';
  selfieCapture.value = null;
  openSelfieCamera();
}

async function verifySelfieAndContinue() {
  if (!capturedCanvas.value) return;
  selfieError.value = '';
  workError.value = '';
  step.value = 'processing';
  try {
    const capture = await processSelfie(capturedCanvas.value);
    selfieCapture.value = capture;
    step.value = 'work_photos';
  } catch (e) {
    if (e instanceof FaceError) {
      selfieError.value = e.message;
      capturedCanvas.value = null;
      previewUrl.value = '';
      selfieCapture.value = null;
      step.value = 'located';
    } else {
      error.value = e.message || 'Could not verify your selfie. Please try again.';
      step.value = 'failed';
    }
  }
}

async function submitAll() {
  if (!selfieCapture.value || capturedWorkCount.value < WORK_PHOTO_COUNT) {
    workError.value = 'Please capture all 4 live work photos before submitting.';
    return;
  }
  workError.value = '';
  step.value = 'uploading';
  try {
    const res = await attendance.submitPunch({
      lat: locationCheck.value.pos.lat,
      lng: locationCheck.value.pos.lng,
      accuracy: locationCheck.value.pos.accuracy,
      deviceId: auth.device.id,
      embedding: selfieCapture.value.embedding,
      blob: selfieCapture.value.blob,
      workBlobs: workPhotos.value.map((p) => p.blob),
    });
    punchKind.value = res.kind;
    resultPunch.value = res.kind === 'out' ? res.record.checkOut : res.record.checkIn;
    revokeAllWorkPhotos();
    navigator.vibrate?.(30);
    step.value = 'done';
  } catch (e) {
    if (e?.status === 400 || e?.status === 422) {
      workError.value = e.message || 'Please check your photos and try again.';
      step.value = 'work_photos';
    } else {
      error.value = e.message || 'Couldn’t save right now. Check your connection and try again.';
      step.value = 'failed';
    }
  }
}

onMounted(locate);
onBeforeUnmount(revokeAllWorkPhotos);
</script>

<template>
  <LiveCamera
    v-if="cameraOpen"
    :mode="cameraMode"
    :title="cameraTitle"
    :subtitle="cameraSubtitle"
    @capture="onCapture"
    @cancel="cameraOpen = false"
  />

  <div v-else class="min-h-screen bg-canvas flex flex-col safe-top safe-bottom">
    <header class="h-14 px-4 bg-canvas/85 backdrop-blur-md flex items-center gap-2 sticky top-0 z-20">
      <button
        v-if="step !== 'processing' && step !== 'uploading'"
        @click="router.push('/')"
        class="h-11 w-11 -ml-1 rounded-full flex items-center justify-center text-ink hover:bg-recessed active:scale-95 transition"
        aria-label="Back to home"
      >
        <ArrowLeft class="w-5 h-5" :stroke-width="1.75" />
      </button>
      <div v-else class="w-11" />
      <h1 class="text-[15.5px] font-medium text-ink flex-1">
        {{ step === 'done' ? 'Done' : (isCheckIn ? 'Check in' : 'Check out') }}
      </h1>
    </header>

    <main class="flex-1 w-full max-w-sm mx-auto px-5 py-6 flex flex-col justify-center gap-6">
      <!-- 4-bar progress: Location -> Selfie -> Work photos -> Done -->
      <div
        class="flex items-center justify-center gap-2 px-8"
        role="progressbar"
        aria-valuemin="1"
        aria-valuemax="4"
        :aria-valuenow="stageIndex + 1"
        aria-label="Punch progress"
      >
        <span
          v-for="idx in [0, 1, 2, 3]"
          :key="idx"
          :class="[
            'h-[3px] flex-1 rounded-full transition-colors duration-300',
            idx <= stageIndex ? 'bg-brand-500 dark:bg-accent-yellow' : 'bg-line',
          ]"
        />
      </div>

      <Transition name="step-forward" mode="out-in">
        <!-- Loading -->
        <div
          v-if="step === 'locating' || step === 'processing' || step === 'uploading'"
          key="loading"
          class="card-surface p-8 text-center space-y-4"
        >
          <div class="mx-auto h-13 w-13 rounded-2xl bg-recessed flex items-center justify-center">
            <div class="w-5 h-5 border-2 border-line border-t-brand-500 rounded-full animate-spin" />
          </div>
          <div class="space-y-1">
            <h2 class="text-[19px] font-semibold tracking-[-0.025em] text-ink">
              {{
                step === 'locating'
                  ? 'Finding your site…'
                  : step === 'processing'
                    ? 'Confirming it’s you…'
                    : 'Uploading photos…'
              }}
            </h2>
            <p class="text-[13.5px] text-ink-2">
              {{
                step === 'locating'
                  ? 'Checking you’re inside your work area.'
                  : step === 'processing'
                    ? 'Matching on your device (first run caches the model).'
                    : 'Saving your selfie and 4 work photos.'
              }}
            </p>
          </div>
        </div>

        <!-- Failed -->
        <div v-else-if="step === 'failed'" key="failed" class="card-surface p-7 text-center space-y-5">
          <div class="mx-auto h-13 w-13 rounded-2xl bg-danger-50 text-danger-700 flex items-center justify-center">
            <AlertCircle class="w-6 h-6" :stroke-width="1.75" />
          </div>
          <div class="space-y-1.5">
            <h2 class="text-[20px] font-semibold tracking-[-0.025em] text-ink">Not quite ready</h2>
            <p role="alert" class="text-[14px] text-ink-2 leading-relaxed">{{ error }}</p>
          </div>
          <div class="flex flex-col gap-2">
            <button @click="locate" class="btn-obsidian w-full py-3.5 text-[14.5px]">
              <RotateCcw class="w-4 h-4" /> Try again
            </button>
            <button @click="router.push('/')" class="btn-ghost w-full py-3 text-[14.5px]">
              Back home
            </button>
          </div>
        </div>

        <!-- Located + Pre-flight summary -->
        <div v-else-if="step === 'located' && locationCheck" key="located" class="card-surface p-7 text-center space-y-5">
          <div class="mx-auto h-13 w-13 rounded-2xl bg-success-50 text-success-700 flex items-center justify-center">
            <MapPinCheck class="w-6 h-6" :stroke-width="1.75" />
          </div>
          <div class="space-y-1">
            <h2 class="text-[22px] font-semibold tracking-[-0.03em] text-ink">
              You're at {{ locationCheck.match.site.name }}
            </h2>
            <p class="text-[13.5px] text-ink-2 tabular-nums">
              {{ Math.round(locationCheck.match.distance) }} m from centre · GPS ±{{ Math.round(locationCheck.pos.accuracy) }} m
            </p>
          </div>

          <div class="flex items-center justify-center gap-2 text-[12px] font-medium">
            <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-success-50 text-success-700">
              <Check class="w-3 h-3" /> Site
            </span>
            <span
              :class="[
                'inline-flex items-center gap-1 px-2.5 py-1 rounded-full',
                locationCheck.pos.accuracy <= MAX_GPS_ACCURACY_METERS
                  ? 'bg-success-50 text-success-700'
                  : 'bg-warn-50 text-warn-700',
              ]"
            >
              <Check v-if="locationCheck.pos.accuracy <= MAX_GPS_ACCURACY_METERS" class="w-3 h-3" />
              GPS
            </span>
          </div>

          <p
            v-if="locationCheck.pos.accuracy > MAX_GPS_ACCURACY_METERS"
            role="status"
            class="text-[12.5px] text-warn-700 bg-warn-50 rounded-xl px-3.5 py-2.5"
          >
            Weak GPS signal — your punch will get a quick admin check.
          </p>

          <p
            v-if="selfieError"
            role="alert"
            class="text-[13px] text-danger-700 bg-danger-50 rounded-xl px-3.5 py-2.5 font-medium"
          >
            {{ selfieError }}
          </p>

          <button @click="openSelfieCamera" class="btn-primary w-full rounded-full py-4 text-[15px]">
            <Camera class="w-4 h-4" />
            {{ selfieError ? 'Retake selfie' : 'Take selfie' }}
          </button>
        </div>

        <!-- Selfie Preview Step -->
        <div v-else-if="step === 'preview' && locationCheck" key="preview" class="card-surface p-5 space-y-4">
          <div class="aspect-[3/4] w-full rounded-2xl overflow-hidden bg-recessed">
            <img
              :src="previewUrl"
              alt="Selfie preview"
              class="w-full h-full object-cover -scale-x-100"
            />
          </div>
          <div class="text-center space-y-0.5">
            <p class="text-[15px] font-semibold text-ink">Looks good?</p>
            <p class="text-[12.5px] text-ink-2 tabular-nums">
              {{ locationCheck.match.site.name }} · Next: 4 live work photos
            </p>
          </div>
          <div class="flex gap-2.5">
            <button type="button" @click="retakePhoto" class="btn-ghost flex-1 py-3 text-[14.5px]">
              Retake
            </button>
            <button type="button" @click="verifySelfieAndContinue" class="btn-primary flex-1 py-3 text-[14.5px]">
              Continue
            </button>
          </div>
        </div>

        <!-- Work Photos Step (4 live camera photos only) -->
        <div v-else-if="step === 'work_photos' && locationCheck" key="work_photos" class="card-surface p-5 space-y-4">
          <div class="text-center space-y-1">
            <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-recessed text-[11.5px] font-medium text-ink-2">
              <ShieldCheck class="w-3.5 h-3.5 text-brand-500" />
              Live camera only
            </div>
            <h2 class="font-display text-[28px] font-semibold tracking-[-0.01em] text-ink leading-tight">
              {{ isCheckIn ? 'Start of work photos' : 'Completed work photos' }}
            </h2>
            <p class="text-[13px] text-ink-2 leading-relaxed">
              {{
                isCheckIn
                  ? 'Take 4 live camera photos showing your work starting.'
                  : 'Take 4 live camera photos showing your completed work.'
              }}
            </p>
          </div>

          <div class="flex items-center justify-between text-[12.5px] font-medium tabular-nums px-0.5">
            <span class="text-ink-2">Progress</span>
            <span :class="capturedWorkCount === WORK_PHOTO_COUNT ? 'text-success-700' : 'text-ink'">
              {{ capturedWorkCount }} / {{ WORK_PHOTO_COUNT }} photos
            </span>
          </div>

          <!-- 2x2 live capture grid -->
          <div class="grid grid-cols-2 gap-3">
            <div
              v-for="(item, idx) in workPhotos"
              :key="idx"
              class="relative aspect-[4/3] rounded-2xl overflow-hidden bg-recessed border border-line"
            >
              <template v-if="item">
                <img
                  :src="item.previewUrl"
                  :alt="`Work photo ${idx + 1}`"
                  class="w-full h-full object-cover"
                />
                <span class="absolute top-2 left-2 h-6 min-w-6 px-1.5 rounded-full bg-black/60 backdrop-blur-sm text-white text-[11px] font-semibold flex items-center justify-center tabular-nums">
                  {{ idx + 1 }}
                </span>
                <button
                  type="button"
                  @click="openWorkCamera(idx)"
                  class="absolute bottom-2 right-2 px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-sm text-white text-[11px] font-medium hover:bg-black/80 active:scale-95 transition"
                >
                  Retake
                </button>
              </template>
              <button
                v-else
                type="button"
                @click="openWorkCamera(idx)"
                class="w-full h-full flex flex-col items-center justify-center gap-1.5 text-ink-3 hover:text-ink hover:bg-recessed/70 active:scale-[0.98] transition"
                :aria-label="`Take work photo ${idx + 1}`"
              >
                <Camera class="w-5 h-5" :stroke-width="1.75" />
                <span class="text-[12px] font-medium tabular-nums">Photo {{ idx + 1 }}</span>
              </button>
            </div>
          </div>

          <p
            v-if="workError"
            role="alert"
            class="text-[12.5px] text-danger-700 bg-danger-50 rounded-xl px-3.5 py-2.5 text-center font-medium"
          >
            {{ workError }}
          </p>

          <div class="space-y-2 pt-1">
            <button
              v-if="capturedWorkCount < WORK_PHOTO_COUNT"
              type="button"
              @click="openWorkCamera(nextEmptySlot)"
              class="btn-primary w-full rounded-full py-4 text-[15px]"
            >
              <Camera class="w-4 h-4" />
              Take photo {{ nextEmptySlot + 1 }} of {{ WORK_PHOTO_COUNT }}
            </button>
            <button
              v-else
              type="button"
              @click="submitAll"
              class="btn-primary w-full rounded-full py-4 text-[15px]"
            >
              <Check class="w-4 h-4" />
              {{ isCheckIn ? 'Complete check in' : 'Complete check out' }}
            </button>

            <button
              type="button"
              @click="retakePhoto"
              class="btn-ghost w-full py-2.5 text-[13.5px]"
            >
              Retake selfie
            </button>
          </div>
        </div>

        <!-- Done with animated SVG tick -->
        <div v-else-if="step === 'done' && resultPunch" key="done" class="card-surface p-7 text-center space-y-5">
          <div
            class="mx-auto h-16 w-16 rounded-full bg-brand-500 dark:bg-accent-yellow text-white dark:text-[#090A0C] flex items-center justify-center shadow-[0_18px_36px_-14px_rgba(253,224,71,0.45)]"
            aria-hidden="true"
          >
            <svg class="w-8 h-8 tick-draw" viewBox="0 0 24 24" fill="none">
              <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </div>
          <div class="space-y-1">
            <h2 class="font-display text-[32px] font-semibold tracking-[-0.01em] text-ink leading-none">
              {{ punchKind === 'out' ? 'Checked out' : 'Checked in' }}
            </h2>
            <p class="text-[14.5px] text-ink-2 tabular-nums">
              <span class="text-ink font-medium">{{ formatTime(resultPunch.time) }}</span> · {{ resultPunch.siteName }}
            </p>
            <p class="text-[12.5px] text-ink-3 pt-1">
              Selfie &amp; 4 work photos saved
            </p>
          </div>

          <p
            v-if="resultPunch.flagReasons?.length"
            role="status"
            class="text-[12.5px] text-warn-700 bg-warn-50 rounded-2xl p-3.5 leading-relaxed"
          >
            Saved — waiting on a quick check:<br />
            <span class="font-medium">{{ resultPunch.flagReasons.map(flagReasonLabel).join(', ') }}</span>
          </p>

          <button @click="router.push('/')" class="btn-obsidian w-full rounded-full py-3.5 text-[15px]">
            Done
          </button>
        </div>
      </Transition>
    </main>
  </div>
</template>

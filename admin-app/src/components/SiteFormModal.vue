<script setup>
import { ref, computed, nextTick } from 'vue';
import { X, ArrowLeft, ArrowRight, LocateFixed, ChevronDown, Link2 } from 'lucide-vue-next';
import { BaseModal, useToast } from '@shared-ui';
import { useAdminStore } from '../stores/admin.js';
import SiteMap from './SiteMap.vue';

const props = defineProps({ site: { type: Object, default: null } });
const emit = defineEmits(['close']);
const admin = useAdminStore();
const toast = useToast();

const TOTAL_STEPS = 3;
const step = ref(1);
const transitionName = ref('step-forward');
const pinMapRef = ref(null);
const radiusMapRef = ref(null);

const name = ref(props.site?.name || '');
const address = ref(props.site?.address || '');
const mapLink = ref('');
const resolvingLink = ref(false);
const lat = ref(props.site?.lat != null ? String(props.site.lat) : '');
const lng = ref(props.site?.lng != null ? String(props.site.lng) : '');
const radius = ref(props.site?.radiusMeters ?? 100);
const showCoords = ref(false);
const locating = ref(false);
const locMsg = ref('');
const busy = ref(false);
const error = ref('');

const radiusPresets = [50, 100, 200, 500];

const previewSites = computed(() => {
  const la = Number(lat.value);
  const ln = Number(lng.value);
  if (lat.value === '' || lng.value === '' || !Number.isFinite(la) || !Number.isFinite(ln)) return [];
  return [{ id: 'preview', name: name.value || 'Site', lat: la, lng: ln, radiusMeters: Number(radius.value) }];
});

const center = computed(() => {
  if (!previewSites.value.length) return null;
  return [previewSites.value[0].lat, previewSites.value[0].lng];
});

const coordLabel = computed(() => {
  if (!previewSites.value.length) return 'No pin yet';
  return `${Number(lat.value).toFixed(4)}, ${Number(lng.value).toFixed(4)}`;
});

const stepHeading = computed(() => ['Name this site', 'Pin the location', 'Set check-in radius'][step.value - 1]);

function onPick(pt) {
  lat.value = pt.lat.toFixed(6);
  lng.value = pt.lng.toFixed(6);
  error.value = '';
}

async function resolveLink(raw = mapLink.value) {
  const input = String(raw || '').trim();
  if (!input) {
    error.value = 'Paste a Google Maps link first.';
    return;
  }
  resolvingLink.value = true;
  error.value = '';
  locMsg.value = '';
  try {
    const res = await admin.resolveMapUrl(input);
    lat.value = Number(res.lat).toFixed(6);
    lng.value = Number(res.lng).toFixed(6);
    if (!address.value.trim() && res.address) {
      address.value = res.address;
    }
    const label = res.address || res.placeName || `${lat.value}, ${lng.value}`;
    locMsg.value = `Pinned · ${label} (${lat.value}, ${lng.value})`;
    await nextTick();
    pinMapRef.value?.moveTo(Number(res.lat), Number(res.lng), 17);
  } catch (e) {
    error.value = e.message || 'Could not extract location from that link.';
  } finally {
    resolvingLink.value = false;
  }
}

function onLinkPaste(e) {
  const pasted = e.clipboardData?.getData('text') || '';
  if (/https?:\/\/|^\s*-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?\s*$/.test(pasted)) {
    nextTick(() => resolveLink(pasted));
  }
}

function useCurrentLocation() {
  if (!navigator.geolocation) {
    locMsg.value = 'Location isn’t available here — tap the map instead.';
    return;
  }
  locating.value = true;
  locMsg.value = '';
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      lat.value = pos.coords.latitude.toFixed(6);
      lng.value = pos.coords.longitude.toFixed(6);
      locating.value = false;
      locMsg.value = 'Pinned to your current location.';
      pinMapRef.value?.moveTo(pos.coords.latitude, pos.coords.longitude, 17);
    },
    () => {
      locating.value = false;
      locMsg.value = 'Couldn’t read location — just tap the map.';
    },
    { enableHighAccuracy: true, timeout: 10000 },
  );
}

async function invalidateMaps() {
  await nextTick();
  setTimeout(() => {
    if (step.value === 2) pinMapRef.value?.invalidate();
    if (step.value === 3) radiusMapRef.value?.invalidate();
  }, 290);
}

function hasValidCoords() {
  const la = Number(lat.value);
  const ln = Number(lng.value);
  return lat.value !== '' && lng.value !== '' && Number.isFinite(la) && Math.abs(la) <= 90 && Number.isFinite(ln) && Math.abs(ln) <= 180;
}

async function goToStep(target) {
  if (target === step.value || target < 1 || target > TOTAL_STEPS) return;
  if (target > step.value) {
    if (step.value === 1 && !name.value.trim()) {
      error.value = 'Please give this site a name.';
      return;
    }
    if (step.value === 2 && !hasValidCoords()) {
      error.value = 'Tap the map or use your location to drop a pin.';
      return;
    }
    transitionName.value = 'step-forward';
  } else {
    transitionName.value = 'step-back';
  }
  error.value = '';
  step.value = target;
  await invalidateMaps();
}

async function save() {
  if (!name.value.trim()) {
    transitionName.value = 'step-back';
    step.value = 1;
    error.value = 'Please give this site a name.';
    return;
  }
  if (!hasValidCoords()) {
    transitionName.value = 'step-back';
    step.value = 2;
    error.value = 'Drop a pin on the map first.';
    await invalidateMaps();
    return;
  }
  busy.value = true;
  error.value = '';
  try {
    await admin.saveSite(
      {
        name: name.value.trim(),
        address: address.value.trim(),
        lat: Number(lat.value),
        lng: Number(lng.value),
        radiusMeters: Number(radius.value),
      },
      props.site?.id || null,
    );
    toast.success(props.site ? 'Site updated.' : 'Site added.');
    emit('close');
  } catch (e) {
    error.value = e.message || 'Could not save site.';
  } finally {
    busy.value = false;
  }
}

function onSubmit() {
  if (step.value < TOTAL_STEPS) goToStep(step.value + 1);
  else save();
}
</script>

<template>
  <BaseModal max-width-class="max-w-lg" labelled-by="site-modal-title" @close="emit('close')">
    <form @submit.prevent="onSubmit" class="flex flex-col flex-1 min-h-0">
      <div class="px-6 pt-5 sm:pt-6 pb-3 flex items-start justify-between gap-3">
        <div>
          <p class="text-[11.5px] uppercase tracking-[0.14em] font-medium text-ink-3">Step {{ step }} of {{ TOTAL_STEPS }}</p>
          <h2 id="site-modal-title" class="font-display text-[26px] font-semibold tracking-[-0.01em] text-ink leading-tight mt-0.5">
            {{ stepHeading }}
          </h2>
        </div>
        <button
          type="button"
          class="h-10 w-10 -mr-2 rounded-full flex items-center justify-center text-ink-3 hover:text-ink hover:bg-recessed transition shrink-0"
          @click="emit('close')"
          aria-label="Close"
        >
          <X class="w-4.5 h-4.5" />
        </button>
      </div>

      <div class="px-6 pb-5">
        <div class="grid grid-cols-3 gap-1.5" role="progressbar" aria-valuemin="1" :aria-valuemax="TOTAL_STEPS" :aria-valuenow="step">
          <span
            v-for="idx in [1, 2, 3]"
            :key="idx"
            :class="[
              'h-[3px] rounded-full transition-colors duration-300',
              idx <= step ? 'bg-brand-500 dark:bg-accent-yellow' : 'bg-line',
            ]"
          />
        </div>
      </div>

      <div class="px-6 pb-5 overflow-y-auto overscroll-contain flex-1 min-h-[220px]">
        <Transition :name="transitionName" mode="out-in">
          <div v-if="step === 1" key="details" class="space-y-4">
            <div class="space-y-1.5">
              <label class="block text-[12.5px] font-medium text-ink-2">Site name</label>
              <input v-model="name" type="text" autofocus placeholder="e.g. Indiranagar Studio" class="input-lux" />
            </div>

            <div class="space-y-1.5">
              <label class="block text-[12.5px] font-medium text-ink-2">Address <span class="text-ink-3 font-normal">· optional</span></label>
              <input v-model="address" type="text" placeholder="Street or landmark" class="input-lux" />
            </div>
          </div>

          <div v-else-if="step === 2" key="pin" class="space-y-3.5">
            <!-- Google Maps link input -->
            <div class="flex items-center gap-2">
              <div class="relative flex-1 min-w-0">
                <Link2 class="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  v-model="mapLink"
                  type="text"
                  placeholder="Paste Google Maps link (maps.app.goo.gl/…)"
                  aria-label="Google Maps location link"
                  @paste="onLinkPaste"
                  @keydown.enter.prevent="resolveLink()"
                  class="input-lux pl-10"
                />
              </div>
              <button
                type="button"
                @click="resolveLink()"
                :disabled="resolvingLink || !mapLink.trim()"
                class="btn-obsidian px-4 min-h-[44px] text-[13px] shrink-0 disabled:opacity-45"
              >
                {{ resolvingLink ? 'Finding…' : 'Get pin' }}
              </button>
            </div>

            <button
              type="button"
              @click="useCurrentLocation"
              :disabled="locating"
              class="w-full min-h-[44px] px-4 py-2.5 rounded-2xl bg-brand-50 text-brand-500 dark:bg-accent-yellow/12 dark:text-accent-yellow dark:border dark:border-accent-yellow/25 text-[13.5px] font-medium flex items-center justify-center gap-2 hover:brightness-95 active:scale-[0.985] transition disabled:opacity-60"
            >
              <LocateFixed :class="['w-4 h-4', locating ? 'animate-pulse' : '']" />
              {{ locating ? 'Finding you…' : 'Use my current location' }}
            </button>
            <p v-if="locMsg" role="status" class="text-[12.5px] text-ink-2 text-center">{{ locMsg }}</p>

            <SiteMap
              ref="pinMapRef"
              :sites="previewSites"
              :center="center"
              :zoom="16"
              :interactive-pick="true"
              height-class="h-56 sm:h-64"
              @pick="onPick"
            />

            <div class="rounded-2xl bg-recessed/60 overflow-hidden">
              <button
                type="button"
                :aria-expanded="showCoords"
                @click="showCoords = !showCoords"
                class="w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between gap-2 text-[12.5px]"
              >
                <span class="text-ink-2 tabular-nums">{{ coordLabel }}</span>
                <span class="inline-flex items-center gap-1 font-medium text-brand-500 dark:text-accent-yellow">
                  Enter coordinates
                  <ChevronDown :class="['w-3.5 h-3.5 transition-transform duration-200', showCoords ? 'rotate-180' : '']" />
                </span>
              </button>
              <div :class="['accordion', showCoords ? 'open' : '']">
                <div class="accordion-inner">
                  <div class="px-4 pb-4 pt-2 grid grid-cols-2 gap-3 border-t border-line">
                    <div class="space-y-1">
                      <label class="block text-[12px] font-medium text-ink-2">Latitude</label>
                      <input v-model="lat" type="number" step="any" inputmode="decimal" class="input-lux bg-surface tabular-nums" />
                    </div>
                    <div class="space-y-1">
                      <label class="block text-[12px] font-medium text-ink-2">Longitude</label>
                      <input v-model="lng" type="number" step="any" inputmode="decimal" class="input-lux bg-surface tabular-nums" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div v-else key="radius" class="space-y-4">
            <SiteMap
              ref="radiusMapRef"
              :sites="previewSites"
              :center="center"
              :zoom="radius > 350 ? 15 : 16"
              height-class="h-52 sm:h-60"
            />

            <div class="grid grid-cols-4 gap-2">
              <button
                v-for="p in radiusPresets"
                :key="p"
                type="button"
                @click="radius = p"
                :class="[
                  'min-h-[42px] rounded-full text-[13px] font-medium tabular-nums transition active:scale-95',
                  Math.round(radius) === p
                    ? 'bg-hero text-accent-yellow border border-accent-yellow/25 dark:bg-accent-yellow dark:text-[#090A0C] dark:border-accent-yellow'
                    : 'bg-recessed text-ink hover:brightness-95',
                ]"
              >
                {{ p }} m
              </button>
            </div>

            <div class="flex items-center gap-3 px-1">
              <input v-model.number="radius" type="range" min="25" max="1000" step="25" aria-label="Radius in meters" class="flex-1 accent-brand-500 dark:accent-accent-yellow" />
              <span class="text-[14px] font-semibold text-ink tabular-nums w-14 text-right">{{ Math.round(radius) }} m</span>
            </div>
            <p class="text-[12.5px] text-ink-2">
              Staff can check in when they're within {{ Math.round(radius) }} m of the pin.
            </p>
          </div>
        </Transition>

        <p v-if="error" role="alert" class="mt-4 text-[13px] text-danger-700 bg-danger-50 rounded-xl px-3.5 py-2.5 font-medium">
          {{ error }}
        </p>
      </div>

      <div class="modal-footer flex items-center gap-2.5">
        <button v-if="step > 1" type="button" @click="goToStep(step - 1)" class="btn-ghost px-4 py-3 text-[14px]">
          <ArrowLeft class="w-4 h-4" />
          Back
        </button>
        <button v-else type="button" @click="emit('close')" class="btn-ghost px-4 py-3 text-[14px]">
          Cancel
        </button>

        <button v-if="step < TOTAL_STEPS" type="button" @click="goToStep(step + 1)" class="btn-primary flex-1 py-3 text-[14.5px]">
          <span>Continue</span>
          <ArrowRight class="w-4 h-4" />
        </button>
        <button v-else type="submit" :disabled="busy" class="btn-primary flex-1 py-3 text-[14.5px] disabled:opacity-50">
          {{ busy ? 'Saving…' : 'Save site' }}
        </button>
      </div>
    </form>
  </BaseModal>
</template>

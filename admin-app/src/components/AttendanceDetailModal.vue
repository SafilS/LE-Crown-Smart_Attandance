<script setup>
import { ref, computed, nextTick } from 'vue';
import { X, Flag, Check, Ban, Plus } from 'lucide-vue-next';
import {
  calculateDayWage,
  evaluateDay,
  flagReasonLabel,
  formatCurrency,
  formatDay,
  formatDuration,
  formatTime,
  hasWageRates,
  parseDateKey,
} from '@shared';
import { BaseModal, SegmentedControl, useToast } from '@shared-ui';
import { useAdminStore } from '../stores/admin.js';
import SelfieThumb from './SelfieThumb.vue';
import SiteMap from './SiteMap.vue';

const props = defineProps({
  record: { type: Object, required: true },
});
const emit = defineEmits(['close']);
const admin = useAdminStore();
const toast = useToast();

const tab = ref('photos');
const tabOrder = ['photos', 'work', 'map'];
const transitionName = ref('step-forward');
const mapRef = ref(null);
const showNote = ref(false);
const note = ref('');
const busy = ref(false);
const error = ref('');

const checkInWorkPhotos = computed(() => props.record.checkIn?.workPhotoUrls || []);
const checkOutWorkPhotos = computed(() => props.record.checkOut?.workPhotoUrls || []);
const totalWorkPhotos = computed(() => checkInWorkPhotos.value.length + checkOutWorkPhotos.value.length);

const employee = computed(() => admin.employees.find((e) => e.uid === props.record.uid) || null);
const shift = computed(
  () => admin.shifts.find((s) => s.id === (props.record.shiftId ?? employee.value?.shiftId)) || null,
);
const evaluation = computed(() => evaluateDay(props.record, shift.value, { day: parseDateKey(props.record.date) }));
const wage = computed(() => (employee.value ? calculateDayWage(evaluation.value, employee.value) : null));

const pins = computed(() => {
  const list = [
    { lat: props.record.checkIn.lat, lng: props.record.checkIn.lng, label: 'Check in', color: '#059669' },
  ];
  if (props.record.checkOut) {
    list.push({ lat: props.record.checkOut.lat, lng: props.record.checkOut.lng, label: 'Check out', color: '#E11D48' });
  }
  return list;
});

async function switchTab(next) {
  if (next === tab.value) return;
  transitionName.value = tabOrder.indexOf(next) > tabOrder.indexOf(tab.value) ? 'step-forward' : 'step-back';
  tab.value = next;
  if (next === 'map') {
    await nextTick();
    setTimeout(() => mapRef.value?.invalidate(), 290);
  }
}

async function submitReview(decision) {
  busy.value = true;
  error.value = '';
  try {
    await admin.reviewAttendance(props.record.id, { decision, note: note.value.trim() });
    toast.success(`${props.record.employeeName} ${decision}.`);
    emit('close');
  } catch (e) {
    error.value = e.message || 'Could not save review.';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <BaseModal max-width-class="max-w-2xl" labelled-by="att-detail-title" @close="emit('close')">
    <div class="px-6 pt-5 sm:pt-6 pb-3 flex items-start justify-between gap-3">
      <div class="min-w-0">
        <h2 id="att-detail-title" class="font-display text-[26px] font-semibold tracking-[-0.01em] text-ink truncate leading-tight">
          {{ record.employeeName }}
        </h2>
        <p class="text-[13px] text-ink-2 tabular-nums mt-0.5">
          {{ formatDay(record.date) }} · {{ formatTime(record.checkIn.time) }}
          <template v-if="record.checkOut"> → {{ formatTime(record.checkOut.time) }}</template>
        </p>
      </div>
      <button
        class="h-10 w-10 -mr-2 rounded-full flex items-center justify-center text-ink-3 hover:text-ink hover:bg-recessed transition shrink-0"
        @click="emit('close')"
        aria-label="Close"
      >
        <X class="w-4.5 h-4.5" />
      </button>
    </div>

    <div class="px-6 pb-4">
      <SegmentedControl
        :model-value="tab"
        aria-label="Attendance detail tabs"
        :options="[
          { value: 'photos', label: 'Selfies' },
          { value: 'work', label: totalWorkPhotos > 0 ? `Work (${totalWorkPhotos})` : 'Work' },
          { value: 'map', label: 'Map & pay' },
        ]"
        @update:model-value="switchTab"
      />
    </div>

    <div class="flex-1 overflow-y-auto overscroll-contain px-6 pb-5">
      <Transition :name="transitionName" mode="out-in">
        <div v-if="tab === 'photos'" key="photos" class="space-y-4">
          <div class="grid grid-cols-2 gap-3" :class="record.checkOut ? 'sm:grid-cols-3' : 'sm:grid-cols-2'">
            <div class="space-y-2">
              <p class="text-[12px] font-medium text-ink-2">Registered</p>
              <SelfieThumb :src="employee?.faceUrl" alt="Registered face" size-class="w-full h-44 sm:h-52" />
            </div>

            <div class="space-y-2">
              <div class="flex items-center justify-between gap-1">
                <p class="text-[12px] font-medium text-success-700">Check in</p>
                <span v-if="record.checkIn.faceScore != null" class="text-[11.5px] font-semibold text-ink tabular-nums">
                  {{ Math.round(record.checkIn.faceScore * 100) }}%
                </span>
              </div>
              <SelfieThumb :src="record.checkIn.photoUrl" alt="Check in" size-class="w-full h-44 sm:h-52" />
            </div>

            <div v-if="record.checkOut" class="col-span-2 sm:col-span-1 space-y-2">
              <div class="flex items-center justify-between gap-1">
                <p class="text-[12px] font-medium text-danger-700">Check out</p>
                <span v-if="record.checkOut.faceScore != null" class="text-[11.5px] font-semibold text-ink tabular-nums">
                  {{ Math.round(record.checkOut.faceScore * 100) }}%
                </span>
              </div>
              <SelfieThumb :src="record.checkOut.photoUrl" alt="Check out" size-class="w-full h-44 sm:h-52" />
            </div>
          </div>

          <div
            v-if="record.checkIn.flagReasons?.length || record.checkOut?.flagReasons?.length"
            class="flex flex-wrap gap-1.5"
          >
            <span
              v-for="reason in [...new Set([...(record.checkIn.flagReasons || []), ...(record.checkOut?.flagReasons || [])])]"
              :key="reason"
              class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11.5px] font-medium bg-warn-50 text-warn-700"
            >
              <Flag class="w-3 h-3 shrink-0" />
              {{ flagReasonLabel(reason) }}
            </span>
          </div>

          <p v-if="record.reviewed" class="text-[13px] text-ink-2 bg-recessed rounded-2xl px-4 py-2.5">
            Reviewed: <span class="font-medium capitalize text-ink">{{ record.reviewDecision }}</span>
            <template v-if="record.reviewNote"> — {{ record.reviewNote }}</template>
          </p>
        </div>

        <div v-else-if="tab === 'work'" key="work" class="space-y-5">
          <div class="space-y-2.5">
            <div class="flex items-center justify-between">
              <p class="text-[12.5px] font-medium text-success-700">Work start (Check in)</p>
              <span class="text-[11.5px] text-ink-3 tabular-nums">{{ checkInWorkPhotos.length }} photos</span>
            </div>
            <div v-if="checkInWorkPhotos.length" class="grid grid-cols-2 gap-3">
              <SelfieThumb
                v-for="(url, idx) in checkInWorkPhotos"
                :key="`in_${idx}`"
                :src="url"
                :alt="`Work start photo ${idx + 1}`"
                size-class="w-full h-36 sm:h-40"
              />
            </div>
            <p v-else class="text-[13px] text-ink-3 bg-recessed rounded-2xl px-4 py-3 text-center">
              No work start photos attached.
            </p>
          </div>

          <div v-if="record.checkOut" class="space-y-2.5">
            <div class="flex items-center justify-between">
              <p class="text-[12.5px] font-medium text-danger-700">Work completed (Check out)</p>
              <span class="text-[11.5px] text-ink-3 tabular-nums">{{ checkOutWorkPhotos.length }} photos</span>
            </div>
            <div v-if="checkOutWorkPhotos.length" class="grid grid-cols-2 gap-3">
              <SelfieThumb
                v-for="(url, idx) in checkOutWorkPhotos"
                :key="`out_${idx}`"
                :src="url"
                :alt="`Work completed photo ${idx + 1}`"
                size-class="w-full h-36 sm:h-40"
              />
            </div>
            <p v-else class="text-[13px] text-ink-3 bg-recessed rounded-2xl px-4 py-3 text-center">
              No completed work photos attached.
            </p>
          </div>
        </div>

        <div v-else key="map" class="space-y-4">
          <SiteMap
            ref="mapRef"
            :sites="admin.sites"
            :pins="pins"
            :center="[record.checkIn.lat, record.checkIn.lng]"
            :zoom="16"
            height-class="h-56 sm:h-64"
          />

          <div class="rounded-2xl bg-recessed/70 px-4 py-2 divide-y divide-line text-[13.5px] tabular-nums">
            <div class="flex items-center justify-between py-2.5">
              <span class="text-ink-2">Site</span>
              <span class="font-medium text-ink">{{ record.checkIn.siteName }} · {{ Math.round(record.checkIn.distanceMeters) }} m</span>
            </div>
            <div class="flex items-center justify-between py-2.5">
              <span class="text-ink-2">GPS accuracy</span>
              <span class="font-medium text-ink">±{{ Math.round(record.checkIn.accuracy) }} m</span>
            </div>
            <div v-if="evaluation.overtimeMinutes > 0" class="flex items-center justify-between py-2.5">
              <span class="text-ink-2">Overtime</span>
              <span class="font-medium text-brand-500">{{ formatDuration(evaluation.overtimeMinutes) }}</span>
            </div>
            <div v-if="employee && hasWageRates(employee) && wage" class="flex items-center justify-between py-2.5">
              <span class="text-ink-2">Day wage</span>
              <span class="font-semibold text-brand-500">
                {{ formatCurrency(wage.totalPay) }}
                <span v-if="wage.overtimePay > 0" class="font-normal text-ink-2 text-[12px]">
                  (incl. {{ formatCurrency(wage.overtimePay) }} OT)
                </span>
              </span>
            </div>
          </div>
        </div>
      </Transition>
    </div>

    <div v-if="record.flagged" class="modal-footer space-y-2.5">
      <p v-if="error" role="alert" class="text-[12.5px] text-danger-700 font-medium">{{ error }}</p>

      <div :class="['accordion', showNote ? 'open' : '']">
        <div class="accordion-inner pb-1">
          <input v-model="note" type="text" placeholder="Optional note…" class="input-lux" />
        </div>
      </div>

      <div class="flex items-center gap-2">
        <button
          v-if="!showNote"
          type="button"
          @click="showNote = true"
          class="min-h-[44px] px-3 rounded-xl text-[13px] font-medium text-ink-2 hover:bg-recessed inline-flex items-center gap-1 shrink-0 transition"
        >
          <Plus class="w-3.5 h-3.5" /> Note
        </button>
        <button
          :disabled="busy"
          @click="submitReview('rejected')"
          class="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-2xl text-[14px] font-medium bg-danger-50 text-danger-700 hover:brightness-95 active:scale-[0.985] disabled:opacity-50 transition"
        >
          <Ban class="w-4 h-4" /> Reject
        </button>
        <button
          :disabled="busy"
          @click="submitReview('approved')"
          class="btn-primary flex-1 min-h-[44px] rounded-2xl text-[14px] disabled:opacity-50"
        >
          <Check class="w-4 h-4" /> Approve
        </button>
      </div>
    </div>
    <div v-else class="pb-4 sm:pb-2 safe-bottom" />
  </BaseModal>
</template>

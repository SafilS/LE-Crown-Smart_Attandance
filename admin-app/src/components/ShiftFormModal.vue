<script setup>
import { ref, computed } from 'vue';
import { X, ArrowLeft, ArrowRight } from 'lucide-vue-next';
import { BaseModal, useToast } from '@shared-ui';
import { useAdminStore } from '../stores/admin.js';

const props = defineProps({ shift: { type: Object, default: null } });
const emit = defineEmits(['close']);
const admin = useAdminStore();
const toast = useToast();

const TOTAL_STEPS = 3;
const step = ref(1);
const transitionName = ref('step-forward');

const weekdays = [
  { id: 1, short: 'M', label: 'Mon' },
  { id: 2, short: 'T', label: 'Tue' },
  { id: 3, short: 'W', label: 'Wed' },
  { id: 4, short: 'T', label: 'Thu' },
  { id: 5, short: 'F', label: 'Fri' },
  { id: 6, short: 'S', label: 'Sat' },
  { id: 7, short: 'S', label: 'Sun' },
];

const nameSuggestions = [
  { name: 'Morning', start: '06:00', end: '14:00' },
  { name: 'General', start: '09:00', end: '18:00' },
  { name: 'Night', start: '21:00', end: '06:00' },
];

const name = ref(props.shift?.name || '');
const start = ref(props.shift?.start || '09:00');
const end = ref(props.shift?.end || '18:00');
const graceMinutes = ref(props.shift?.graceMinutes ?? 10);
const halfDayAfterMinutes = ref(props.shift?.halfDayAfterMinutes ?? 120);
const minFullDayHours = ref(((props.shift?.minFullDayMinutes ?? 360) / 60).toString());
const workDays = ref(new Set(props.shift?.workDays || [1, 2, 3, 4, 5, 6]));
const busy = ref(false);
const error = ref('');

const stepHeading = computed(() => ['Name & hours', 'Work days', 'Attendance rules'][step.value - 1]);

const ruleSummary = computed(() => {
  const half = Number(halfDayAfterMinutes.value || 0);
  const lateText = half >= 60 && half % 60 === 0 ? `${half / 60} hours` : `${half} min`;
  return `Up to ${graceMinutes.value || 0} min late counts as on time. Late past ${lateText} or working under ${minFullDayHours.value} hrs becomes a half day.`;
});

function applyNameSuggestion(s) {
  name.value = s.name;
  start.value = s.start;
  end.value = s.end;
  error.value = '';
}

function setDayPreset(days) {
  workDays.value = new Set(days);
  error.value = '';
}

function toggleDay(d) {
  const next = new Set(workDays.value);
  if (next.has(d)) next.delete(d);
  else next.add(d);
  workDays.value = next;
}

function isSameDays(arr) {
  return workDays.value.size === arr.length && arr.every((d) => workDays.value.has(d));
}

function validateStep(n) {
  if (n === 1 && !name.value.trim()) {
    error.value = 'Please name this shift.';
    return false;
  }
  if (n === 2 && !workDays.value.size) {
    error.value = 'Select at least one work day.';
    return false;
  }
  error.value = '';
  return true;
}

function goToStep(target) {
  if (target === step.value || target < 1 || target > TOTAL_STEPS) return;
  if (target > step.value) {
    if (!validateStep(step.value)) return;
    transitionName.value = 'step-forward';
  } else {
    transitionName.value = 'step-back';
  }
  error.value = '';
  step.value = target;
}

async function save() {
  if (!validateStep(1)) {
    transitionName.value = 'step-back';
    step.value = 1;
    return;
  }
  if (!validateStep(2)) {
    transitionName.value = 'step-back';
    step.value = 2;
    return;
  }
  const minHours = Number(minFullDayHours.value);
  if (!Number.isFinite(minHours) || minHours < 0) {
    error.value = 'Enter valid minimum hours.';
    return;
  }

  busy.value = true;
  error.value = '';
  try {
    await admin.saveShift(
      {
        name: name.value.trim(),
        start: start.value,
        end: end.value,
        graceMinutes: Number(graceMinutes.value) || 0,
        halfDayAfterMinutes: Number(halfDayAfterMinutes.value) || 0,
        minFullDayMinutes: Math.round(minHours * 60),
        workDays: Array.from(workDays.value).sort((a, b) => a - b),
      },
      props.shift?.id || null,
    );
    toast.success(props.shift ? 'Shift updated.' : 'Shift created.');
    emit('close');
  } catch (e) {
    error.value = e.message || 'Could not save shift.';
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
  <BaseModal max-width-class="max-w-md" labelled-by="shift-modal-title" @close="emit('close')">
    <form @submit.prevent="onSubmit" class="flex flex-col flex-1 min-h-0">
      <div class="px-6 pt-5 sm:pt-6 pb-3 flex items-start justify-between gap-3">
        <div>
          <p class="text-[11.5px] uppercase tracking-[0.14em] font-medium text-ink-3">Step {{ step }} of {{ TOTAL_STEPS }}</p>
          <h2 id="shift-modal-title" class="font-display text-[26px] font-semibold tracking-[-0.01em] text-ink leading-tight mt-0.5">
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
        <div v-if="!shift" class="grid grid-cols-3 gap-1.5" role="progressbar" aria-valuemin="1" :aria-valuemax="TOTAL_STEPS" :aria-valuenow="step">
          <span
            v-for="idx in [1, 2, 3]"
            :key="idx"
            :class="[
              'h-[3px] rounded-full transition-colors duration-300',
              idx <= step ? 'bg-brand-500 dark:bg-accent-yellow' : 'bg-line',
            ]"
          />
        </div>
        <div v-else class="grid grid-cols-3 gap-1 bg-recessed rounded-2xl p-1" role="tablist">
          <button
            v-for="(label, idx) in ['Hours', 'Days', 'Rules']"
            :key="label"
            type="button"
            role="tab"
            :aria-selected="step === idx + 1"
            @click="goToStep(idx + 1)"
            :class="[
              'py-2 rounded-xl text-[12px] font-medium transition-[background-color,color,box-shadow] duration-200',
              step === idx + 1 ? 'bg-surface text-ink dark:text-accent-yellow shadow-1' : 'text-ink-2 hover:text-ink',
            ]"
          >
            {{ label }}
          </button>
        </div>
      </div>

      <div class="px-6 pb-5 overflow-y-auto overscroll-contain flex-1 min-h-[210px]">
        <Transition :name="transitionName" mode="out-in">
          <div v-if="step === 1" key="hours" class="space-y-4">
            <div class="space-y-2">
              <label class="block text-[12.5px] font-medium text-ink-2">Shift name</label>
              <input v-model="name" type="text" autofocus placeholder="e.g. General" class="input-lux" />
              <div v-if="!shift" class="flex flex-wrap gap-2 pt-0.5">
                <button
                  v-for="s in nameSuggestions"
                  :key="s.name"
                  type="button"
                  @click="applyNameSuggestion(s)"
                  :class="[
                    'px-4 min-h-[38px] rounded-full text-[12.5px] font-medium transition active:scale-95',
                    name === s.name
                      ? 'bg-hero text-accent-yellow border border-accent-yellow/25 dark:bg-accent-yellow dark:text-[#090A0C] dark:border-accent-yellow'
                      : 'bg-recessed text-ink-2 hover:text-ink',
                  ]"
                >
                  {{ s.name }}
                </button>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-3 pt-1">
              <div class="space-y-1.5">
                <label class="block text-[12.5px] font-medium text-ink-2">Starts</label>
                <input v-model="start" type="time" required class="input-lux tabular-nums" />
              </div>
              <div class="space-y-1.5">
                <label class="block text-[12.5px] font-medium text-ink-2">Ends</label>
                <input v-model="end" type="time" required class="input-lux tabular-nums" />
              </div>
            </div>
          </div>

          <div v-else-if="step === 2" key="days" class="space-y-5">
            <div class="grid grid-cols-7 gap-1.5">
              <button
                v-for="d in weekdays"
                :key="d.id"
                type="button"
                :aria-label="d.label"
                :aria-pressed="workDays.has(d.id)"
                @click="toggleDay(d.id)"
                :class="[
                  'h-11 rounded-full text-[13.5px] font-medium transition active:scale-95',
                  workDays.has(d.id)
                    ? 'bg-hero text-accent-yellow border border-accent-yellow/25 dark:bg-accent-yellow dark:text-[#090A0C] dark:border-accent-yellow'
                    : 'bg-recessed text-ink-2 hover:text-ink',
                ]"
              >
                {{ d.short }}
              </button>
            </div>

            <div class="flex flex-wrap gap-2">
              <button
                type="button"
                @click="setDayPreset([1, 2, 3, 4, 5])"
                :class="[
                  'px-4 min-h-[40px] rounded-full text-[12.5px] font-medium transition active:scale-95',
                  isSameDays([1, 2, 3, 4, 5])
                    ? 'bg-hero text-accent-yellow border border-accent-yellow/25 dark:bg-accent-yellow dark:text-[#090A0C] dark:border-accent-yellow'
                    : 'bg-recessed text-ink',
                ]"
              >
                Mon – Fri
              </button>
              <button
                type="button"
                @click="setDayPreset([1, 2, 3, 4, 5, 6])"
                :class="[
                  'px-4 min-h-[40px] rounded-full text-[12.5px] font-medium transition active:scale-95',
                  isSameDays([1, 2, 3, 4, 5, 6])
                    ? 'bg-hero text-accent-yellow border border-accent-yellow/25 dark:bg-accent-yellow dark:text-[#090A0C] dark:border-accent-yellow'
                    : 'bg-recessed text-ink',
                ]"
              >
                Mon – Sat
              </button>
              <button
                type="button"
                @click="setDayPreset([1, 2, 3, 4, 5, 6, 7])"
                :class="[
                  'px-4 min-h-[40px] rounded-full text-[12.5px] font-medium transition active:scale-95',
                  isSameDays([1, 2, 3, 4, 5, 6, 7])
                    ? 'bg-hero text-accent-yellow border border-accent-yellow/25 dark:bg-accent-yellow dark:text-[#090A0C] dark:border-accent-yellow'
                    : 'bg-recessed text-ink',
                ]"
              >
                Every day
              </button>
            </div>
          </div>

          <div v-else key="rules" class="space-y-4">
            <div class="grid grid-cols-2 gap-3">
              <div class="space-y-1.5">
                <label class="block text-[12px] font-medium text-ink-2">Grace (min)</label>
                <input v-model.number="graceMinutes" type="number" inputmode="numeric" min="0" class="input-lux tabular-nums" />
              </div>
              <div class="space-y-1.5">
                <label class="block text-[12px] font-medium text-ink-2">Min full day (hrs)</label>
                <input v-model="minFullDayHours" type="number" inputmode="decimal" step="0.5" min="0" class="input-lux tabular-nums" />
              </div>
            </div>

            <div class="space-y-1.5">
              <label class="block text-[12px] font-medium text-ink-2">Half-day if late past (min)</label>
              <input v-model.number="halfDayAfterMinutes" type="number" inputmode="numeric" min="0" class="input-lux tabular-nums" />
            </div>

            <p class="text-[13px] text-ink-2 bg-recessed/70 rounded-2xl px-4 py-3 leading-relaxed">
              {{ ruleSummary }}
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
          {{ busy ? 'Saving…' : 'Save shift' }}
        </button>
      </div>
    </form>
  </BaseModal>
</template>

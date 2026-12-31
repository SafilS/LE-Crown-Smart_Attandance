<script setup>
import { ref, computed } from 'vue';
import { X, ArrowRight, ArrowLeft, Plus, ChevronDown, Sparkles } from 'lucide-vue-next';
import { formatCurrency } from '@shared';
import { BaseModal } from '@shared-ui';
import { useAdminStore } from '../stores/admin.js';

const props = defineProps({
  employee: { type: Object, default: null },
});
const emit = defineEmits(['close', 'saved']);
const admin = useAdminStore();

const isNew = computed(() => !props.employee);
const TOTAL_STEPS = 4;
const stepLabels = ['Name', 'Access', 'Pay', 'Work'];

const step = ref(1);
const transitionName = ref('step-forward');

const name = ref(props.employee?.name || '');
const employeeCode = ref(props.employee?.employeeCode || '');
const phone = ref(props.employee?.phone || '');
const email = ref(props.employee?.email || '');
const password = ref('');
const role = ref(props.employee?.role || 'employee');

const defaultShiftId =
  props.employee?.shiftId ??
  (!props.employee && admin.shifts.length === 1 ? admin.shifts[0].id : '');
const shiftId = ref(defaultShiftId);

const siteIds = ref(new Set(props.employee?.siteIds || []));
const dailyWage = ref(props.employee?.dailyWage > 0 ? String(props.employee.dailyWage) : '');
const active = ref(props.employee?.active ?? true);

const showMoreBasics = ref(Boolean(props.employee?.phone || props.employee?.employeeCode));
const showAccountSettings = ref(false);

const busy = ref(false);
const error = ref('');

const wagePresets = [500, 600, 800, 1000, 1200];

const firstName = computed(() => name.value.trim().split(/\s+/)[0] || '');
const emailPlaceholder = computed(() => {
  const slug = firstName.value.toLowerCase().replace(/[^a-z0-9]/g, '');
  return slug ? `${slug}@company.com` : 'name@company.com';
});

const parsedDaily = computed(() => {
  const n = Number(dailyWage.value);
  return Number.isFinite(n) && n > 0 ? n : 0;
});

const accountSummary = computed(() => {
  const roleLabel = role.value === 'admin' ? 'Admin' : 'Employee';
  return `${roleLabel} · ${active.value ? 'Active' : 'Inactive'}`;
});

const stepHeading = computed(() => {
  if (!isNew.value) {
    return ['Name & contact', 'Sign-in & access', 'Daily rate', 'Shift & sites'][step.value - 1];
  }
  return [
    "Who's joining?",
    'How will they sign in?',
    "What's their daily rate?",
    'Where and when do they work?',
  ][step.value - 1];
});

const finalCtaLabel = computed(() => {
  if (busy.value) return 'Saving…';
  if (!isNew.value) return 'Save changes';
  return firstName.value ? `Add ${firstName.value}` : 'Add employee';
});

function suggestPassword() {
  const raw = firstName.value.replace(/[^a-zA-Z]/g, '');
  const prefix = raw ? raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase() : 'Team';
  const digits = Math.floor(1000 + Math.random() * 9000);
  password.value = `${prefix}#${digits}!`;
  error.value = '';
}

function toggleSite(id) {
  const next = new Set(siteIds.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  siteIds.value = next;
}

function validateStep(n) {
  if (n === 1) {
    if (!name.value.trim()) {
      error.value = 'Please enter their name.';
      return false;
    }
  } else if (n === 2) {
    if (!email.value.trim() || !email.value.includes('@')) {
      error.value = 'Enter a valid email address.';
      return false;
    }
    if (isNew.value && password.value.length < 8) {
      error.value = 'Use at least 8 characters for the password.';
      return false;
    }
  } else if (n === 3) {
    if (dailyWage.value.trim() !== '') {
      const wageNum = Number(dailyWage.value);
      if (!Number.isFinite(wageNum) || wageNum < 0) {
        error.value = 'Enter a valid daily wage amount.';
        return false;
      }
    }
  }
  error.value = '';
  return true;
}

function goToStep(target) {
  if (target === step.value || target < 1 || target > TOTAL_STEPS) return;
  if (target > step.value) {
    for (let s = step.value; s < target; s++) {
      if (!validateStep(s)) {
        if (s !== step.value) {
          transitionName.value = s > step.value ? 'step-forward' : 'step-back';
          step.value = s;
        }
        return;
      }
    }
    transitionName.value = 'step-forward';
  } else {
    transitionName.value = 'step-back';
  }
  error.value = '';
  step.value = target;
}

async function save() {
  for (let s = 1; s <= 3; s++) {
    if (!validateStep(s)) {
      transitionName.value = s < step.value ? 'step-back' : 'step-forward';
      step.value = s;
      return;
    }
  }
  const wageNum = dailyWage.value.trim() === '' ? 0 : Number(dailyWage.value);

  busy.value = true;
  error.value = '';
  const payload = {
    name: name.value.trim(),
    email: email.value.trim().toLowerCase(),
    phone: phone.value.trim(),
    employeeCode: employeeCode.value.trim(),
    role: role.value,
    active: active.value,
    siteIds: Array.from(siteIds.value),
    shiftId: shiftId.value || null,
    dailyWage: wageNum,
  };
  if (isNew.value) payload.password = password.value;

  try {
    await admin.saveEmployee(payload, props.employee?.uid || null);
    emit('saved', isNew.value ? `${firstName.value || 'Employee'} added.` : 'Changes saved.');
    emit('close');
  } catch (e) {
    error.value = e.message || 'Could not save employee.';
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
  <BaseModal max-width-class="max-w-md" labelled-by="emp-modal-title" @close="emit('close')">
    <form @submit.prevent="onSubmit" class="flex flex-col flex-1 min-h-0">
      <div class="px-6 pt-5 sm:pt-6 pb-3 flex items-start justify-between gap-3">
        <div class="min-w-0">
          <p class="text-[11.5px] uppercase tracking-[0.14em] font-medium text-ink-3">
            {{ isNew ? `Step ${step} of ${TOTAL_STEPS}` : employee.name }}
          </p>
          <h2 id="emp-modal-title" class="font-display text-[26px] font-semibold tracking-[-0.01em] text-ink leading-tight mt-0.5">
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
        <div
          v-if="isNew"
          class="grid grid-cols-4 gap-1.5"
          role="progressbar"
          aria-valuemin="1"
          :aria-valuemax="TOTAL_STEPS"
          :aria-valuenow="step"
        >
          <span
            v-for="idx in [1, 2, 3, 4]"
            :key="idx"
            :class="[
              'h-[3px] rounded-full transition-colors duration-300',
              idx <= step ? 'bg-brand-500 dark:bg-accent-yellow' : 'bg-line',
            ]"
          />
        </div>
        <div v-else class="grid grid-cols-4 gap-1 bg-recessed rounded-2xl p-1" role="tablist" aria-label="Employee form sections">
          <button
            v-for="(label, idx) in stepLabels"
            :key="label"
            type="button"
            role="tab"
            :aria-selected="step === idx + 1"
            @click="goToStep(idx + 1)"
            :class="[
              'py-2 rounded-xl text-[12px] font-medium transition-[background-color,color,box-shadow] duration-200',
              step === idx + 1
                ? 'bg-surface text-ink dark:text-accent-yellow shadow-1'
                : 'text-ink-2 hover:text-ink',
            ]"
          >
            {{ label }}
          </button>
        </div>
      </div>

      <div class="px-6 pb-5 overflow-y-auto overscroll-contain flex-1 min-h-[210px]">
        <Transition :name="transitionName" mode="out-in">
          <div v-if="step === 1" key="s1" class="space-y-4">
            <div class="space-y-1.5">
              <label class="block text-[12.5px] font-medium text-ink-2">Full name</label>
              <input
                v-model="name"
                type="text"
                autofocus
                placeholder="e.g. Arun Kumar"
                class="input-lux"
              />
            </div>

            <div>
              <button
                type="button"
                :aria-expanded="showMoreBasics"
                @click="showMoreBasics = !showMoreBasics"
                class="inline-flex items-center gap-1.5 min-h-[40px] text-[13px] font-medium text-brand-500 dark:text-accent-yellow hover:underline transition"
              >
                <Plus :class="['w-3.5 h-3.5 transition-transform duration-200', showMoreBasics ? 'rotate-45' : '']" />
                {{ showMoreBasics ? 'Hide phone & code' : 'Add phone or employee code' }}
              </button>

              <div :class="['accordion', showMoreBasics ? 'open' : '']">
                <div class="accordion-inner">
                  <div class="grid grid-cols-2 gap-3 pt-2.5">
                    <div class="space-y-1.5">
                      <label class="block text-[12px] font-medium text-ink-2">Phone</label>
                      <input v-model="phone" type="tel" placeholder="Optional" class="input-lux" />
                    </div>
                    <div class="space-y-1.5">
                      <label class="block text-[12px] font-medium text-ink-2">Code</label>
                      <input v-model="employeeCode" type="text" placeholder="Optional" class="input-lux" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div v-else-if="step === 2" key="s2" class="space-y-4">
            <div class="space-y-1.5">
              <label class="block text-[12.5px] font-medium text-ink-2">Email</label>
              <input v-model="email" type="email" :placeholder="emailPlaceholder" class="input-lux" />
            </div>

            <div v-if="isNew" class="space-y-1.5">
              <div class="flex items-center justify-between">
                <label class="block text-[12.5px] font-medium text-ink-2">Initial password</label>
                <button
                  type="button"
                  @click="suggestPassword"
                  class="inline-flex items-center gap-1 min-h-[36px] px-2 text-[12.5px] font-medium text-brand-500 dark:text-accent-yellow hover:underline transition"
                >
                  <Sparkles class="w-3.5 h-3.5" />
                  Suggest
                </button>
              </div>
              <input v-model="password" type="text" placeholder="At least 8 characters" class="input-lux tabular-nums" />
              <p class="text-[12px] text-ink-3">Share this once — you can reset it anytime.</p>
            </div>

            <div class="rounded-2xl bg-recessed/60 overflow-hidden">
              <button
                type="button"
                :aria-expanded="showAccountSettings"
                @click="showAccountSettings = !showAccountSettings"
                class="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-2 text-left text-[13px]"
              >
                <span class="text-ink font-medium">{{ accountSummary }}</span>
                <span class="inline-flex items-center gap-1 text-[12.5px] font-medium text-brand-500 dark:text-accent-yellow">
                  Change
                  <ChevronDown :class="['w-3.5 h-3.5 transition-transform duration-200', showAccountSettings ? 'rotate-180' : '']" />
                </span>
              </button>

              <div :class="['accordion', showAccountSettings ? 'open' : '']">
                <div class="accordion-inner">
                  <div class="px-4 pb-4 pt-2 space-y-3 border-t border-line">
                    <div class="space-y-1.5">
                      <label class="block text-[12px] font-medium text-ink-2">Role</label>
                      <select v-model="role" class="input-lux bg-surface">
                        <option value="employee">Employee</option>
                        <option value="admin">Admin</option>
                      </select>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      :aria-checked="active"
                      @click="active = !active"
                      class="w-full flex items-center justify-between gap-4 py-1 text-left"
                    >
                      <div>
                        <p class="text-[13.5px] font-medium text-ink">Active account</p>
                        <p class="text-[12px] text-ink-2">Inactive staff can't check in.</p>
                      </div>
                      <span
                        :class="[
                          'relative inline-flex h-7 w-12 items-center rounded-full shrink-0 transition-colors duration-200',
                          active ? 'bg-brand-500 dark:bg-accent-yellow' : 'bg-ink-3/35',
                        ]"
                      >
                        <span
                          :class="[
                            'inline-block h-5.5 w-5.5 rounded-full bg-white shadow-sm transform transition-transform duration-200',
                            active ? 'translate-x-[23px] dark:bg-[#090A0C]' : 'translate-x-[3px]',
                          ]"
                        />
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div v-else-if="step === 3" key="s3" class="space-y-5">
            <div class="space-y-2">
              <div class="relative">
                <span class="absolute left-4 top-1/2 -translate-y-1/2 text-[24px] font-light text-ink-3">₹</span>
                <input
                  v-model="dailyWage"
                  type="number"
                  inputmode="decimal"
                  min="0"
                  step="0.01"
                  placeholder="0"
                  class="input-lux pl-10 py-4 text-[28px] sm:text-[26px] font-light tracking-[-0.03em] tabular-nums"
                />
              </div>
              <p class="text-[13px] text-ink-2 tabular-nums">
                <template v-if="parsedDaily > 0">
                  Half-day <span class="text-brand-500 dark:text-accent-yellow font-medium">{{ formatCurrency(parsedDaily / 2) }}</span> ·
                  Hourly <span class="text-brand-500 dark:text-accent-yellow font-medium">{{ formatCurrency(parsedDaily / 8) }}/hr</span>
                </template>
                <template v-else>
                  Optional — you can set this later.
                </template>
              </p>
            </div>

            <div class="flex flex-wrap gap-2">
              <button
                v-for="preset in wagePresets"
                :key="preset"
                type="button"
                @click="dailyWage = String(preset)"
                :class="[
                  'px-4 min-h-[40px] rounded-full text-[13px] font-medium tabular-nums transition active:scale-95',
                  parsedDaily === preset
                    ? 'bg-hero text-accent-yellow border border-accent-yellow/25 dark:bg-accent-yellow dark:text-[#090A0C] dark:border-accent-yellow'
                    : 'bg-recessed text-ink hover:brightness-95',
                ]"
              >
                ₹{{ preset.toLocaleString('en-IN') }}
              </button>
            </div>
          </div>

          <div v-else key="s4" class="space-y-5">
            <div class="space-y-2">
              <label class="block text-[12.5px] font-medium text-ink-2">Shift</label>
              <div class="space-y-1.5">
                <button
                  v-for="s in admin.shifts"
                  :key="s.id"
                  type="button"
                  @click="shiftId = s.id"
                  :class="[
                    'w-full min-h-[48px] px-4 py-3 rounded-2xl flex items-center justify-between gap-3 text-left transition active:scale-[0.99]',
                    shiftId === s.id
                      ? 'bg-hero text-accent-yellow border border-accent-yellow/25 dark:bg-accent-yellow dark:text-[#090A0C] dark:border-accent-yellow'
                      : 'bg-recessed text-ink hover:brightness-96',
                  ]"
                >
                  <span class="text-[14px] font-medium truncate">{{ s.name }}</span>
                  <span :class="['text-[12.5px] tabular-nums shrink-0', shiftId === s.id ? 'opacity-75' : 'text-ink-2']">
                    {{ s.start }} – {{ s.end }}
                  </span>
                </button>

                <button
                  type="button"
                  @click="shiftId = ''"
                  :class="[
                    'w-full min-h-[44px] px-4 py-2.5 rounded-2xl text-left text-[13px] font-medium transition',
                    shiftId === ''
                      ? 'bg-hero text-accent-yellow border border-accent-yellow/25 dark:bg-accent-yellow dark:text-[#090A0C] dark:border-accent-yellow'
                      : 'bg-recessed text-ink-2 hover:text-ink',
                  ]"
                >
                  No shift
                </button>
              </div>
            </div>

            <div class="space-y-2">
              <label class="block text-[12.5px] font-medium text-ink-2">Allowed sites</label>
              <p v-if="!admin.sites.length" class="text-[12.5px] text-ink-3">No sites yet — add one under Sites.</p>
              <div v-else class="flex flex-wrap gap-2">
                <button
                  v-for="s in admin.sites"
                  :key="s.id"
                  type="button"
                  @click="toggleSite(s.id)"
                  :class="[
                    'px-4 min-h-[40px] rounded-full text-[13px] font-medium transition active:scale-95',
                    siteIds.has(s.id)
                      ? 'bg-hero text-accent-yellow border border-accent-yellow/25 dark:bg-accent-yellow dark:text-[#090A0C] dark:border-accent-yellow'
                      : 'bg-recessed text-ink-2 hover:text-ink',
                  ]"
                >
                  {{ s.name }}
                </button>
              </div>
              <p class="text-[12px] text-ink-3">Any site works by default.</p>
            </div>
          </div>
        </Transition>

        <p
          v-if="error"
          role="alert"
          class="mt-4 text-[13px] text-danger-700 bg-danger-50 rounded-xl px-3.5 py-2.5 font-medium"
        >
          {{ error }}
        </p>
      </div>

      <div class="modal-footer flex items-center gap-2.5">
        <button v-if="step > 1" type="button" @click="goToStep(step - 1)" class="btn-ghost px-4 py-3 text-[14px]">
          <ArrowLeft class="w-4 h-4" />
          Back
        </button>
        <button v-else-if="isNew" type="button" @click="emit('close')" class="btn-ghost px-4 py-3 text-[14px]">
          Cancel
        </button>
        <button v-else type="button" @click="save" :disabled="busy" class="btn-ghost px-4 py-3 text-[14px] disabled:opacity-50">
          {{ busy ? 'Saving…' : 'Save' }}
        </button>

        <button v-if="step < TOTAL_STEPS" type="button" @click="goToStep(step + 1)" class="btn-primary flex-1 py-3 text-[14.5px]">
          <span>Continue</span>
          <ArrowRight class="w-4 h-4" />
        </button>
        <button v-else type="submit" :disabled="busy" class="btn-primary flex-1 py-3 text-[14.5px] disabled:opacity-50">
          {{ finalCtaLabel }}
        </button>
      </div>
    </form>
  </BaseModal>
</template>

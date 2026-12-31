<script setup>
import { ref, computed, watch } from 'vue';
import { ChevronLeft, ChevronRight, ChevronDown, X } from 'lucide-vue-next';
import {
  DayStatus,
  calculateDayWage,
  dateKey,
  daysInRange,
  evaluateDay,
  formatCurrency,
  formatDay,
  formatDuration,
  formatTime,
  hasWageRates,
} from '@shared';
import {
  BaseModal,
  EmptyState,
  SegmentedControl,
  Skeleton,
  StatusBadge,
} from '@shared-ui';
import { useAuthStore } from '../stores/auth.js';
import { useAttendanceStore } from '../stores/attendance.js';

const auth = useAuthStore();
const attendance = useAttendanceStore();

const now = new Date();
const monthDate = ref(new Date(now.getFullYear(), now.getMonth(), 1));
const viewMode = ref('calendar'); // calendar | list
const records = ref([]);
const loading = ref(false);
const error = ref('');
const expandedKey = ref(null);
const selectedDay = ref(null);
const lightboxUrl = ref(null);

const joinedKey = computed(() =>
  auth.user?.createdAt ? dateKey(new Date(auth.user.createdAt)) : null,
);
const isBeforeJoinMonth = computed(() => {
  if (!joinedKey.value) return false;
  const [jy, jm] = joinedKey.value.split('-').map(Number);
  const y = monthDate.value.getFullYear();
  const m = monthDate.value.getMonth() + 1;
  return y < jy || (y === jy && m <= jm);
});

const isCurrentMonth = computed(
  () => monthDate.value.getFullYear() === now.getFullYear() && monthDate.value.getMonth() === now.getMonth(),
);
const monthLabel = computed(() =>
  new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(monthDate.value),
);

function shiftMonth(delta) {
  expandedKey.value = null;
  selectedDay.value = null;
  monthDate.value = new Date(monthDate.value.getFullYear(), monthDate.value.getMonth() + delta, 1);
}

function toggleRow(item) {
  if (!item.record) return;
  expandedKey.value = expandedKey.value === item.key ? null : item.key;
}

async function load() {
  loading.value = true;
  error.value = '';
  try {
    records.value = await attendance.fetchMonth(monthDate.value.getFullYear(), monthDate.value.getMonth());
  } catch (e) {
    error.value = e.message || 'Could not load your history.';
  } finally {
    loading.value = false;
  }
}

watch(monthDate, load, { immediate: true });

const items = computed(() => {
  const byDate = new Map(records.value.map((r) => [r.date, r]));
  const last = isCurrentMonth.value
    ? now
    : new Date(monthDate.value.getFullYear(), monthDate.value.getMonth() + 1, 0);
  const days = daysInRange(monthDate.value, last).reverse();
  const out = [];
  for (const day of days) {
    const key = dateKey(day);
    const rec = byDate.get(key) || null;
    if (joinedKey.value && key < joinedKey.value && !rec) continue;
    const ev = evaluateDay(rec, attendance.myShift, { day, now });
    const wage = calculateDayWage(ev, auth.user);
    out.push({ day, key, record: rec, eval: ev, wage });
  }
  return out;
});

// Calendar heat-map grid (Mon–Sun)
const calendarCells = computed(() => {
  const year = monthDate.value.getFullYear();
  const month = monthDate.value.getMonth();
  const first = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0).getDate();
  const jsDay = first.getDay(); // 0=Sun..6=Sat
  const leadingBlanks = jsDay === 0 ? 6 : jsDay - 1;
  const byKey = new Map(items.value.map((i) => [i.key, i]));

  const cells = [];
  for (let b = 0; b < leadingBlanks; b++) cells.push({ blank: true, key: `b_${b}` });
  for (let d = 1; d <= lastDay; d++) {
    const dt = new Date(year, month, d);
    const key = dateKey(dt);
    const item = byKey.get(key) || null;
    cells.push({
      blank: false,
      key,
      dateNum: d,
      item,
      isToday: key === dateKey(now),
      isFuture: dt > now,
    });
  }
  return cells;
});

function cellClass(cell) {
  if (cell.isFuture || !cell.item) return 'bg-recessed/50 text-ink-3';
  switch (cell.item.eval.status) {
    case DayStatus.present:
    case DayStatus.inProgress:
      return 'bg-success-50 text-success-700 font-semibold';
    case DayStatus.late:
    case DayStatus.halfDay:
      return 'bg-warn-50 text-warn-700 font-semibold';
    case DayStatus.absent:
      return 'bg-danger-50 text-danger-700 font-semibold';
    default:
      return 'bg-recessed/70 text-ink-3';
  }
}

const presentCount = computed(() =>
  items.value.filter((i) =>
    [DayStatus.present, DayStatus.late, DayStatus.halfDay, DayStatus.inProgress].includes(i.eval.status),
  ).length,
);
const lateCount = computed(() => items.value.filter((i) => i.eval.status === DayStatus.late).length);
const halfCount = computed(() => items.value.filter((i) => i.eval.status === DayStatus.halfDay).length);
const absentCount = computed(() => items.value.filter((i) => i.eval.status === DayStatus.absent).length);
const totalEarned = computed(() => items.value.reduce((s, i) => s + i.wage.totalPay, 0));

const weekdayFmt = new Intl.DateTimeFormat('en-IN', { weekday: 'short' });
const monthShortFmt = new Intl.DateTimeFormat('en-IN', { month: 'short' });
</script>

<template>
  <div class="min-h-screen bg-canvas flex flex-col safe-top">
    <main class="flex-1 w-full max-w-md mx-auto px-5 pt-7 pb-8 space-y-4">
      <div class="flex items-center justify-between gap-3 px-0.5">
        <h1 class="font-display text-[32px] font-semibold tracking-[-0.01em] text-ink leading-none">History</h1>
        <SegmentedControl
          v-model="viewMode"
          aria-label="History view"
          :full-width="false"
          :compact="true"
          :options="[
            { value: 'calendar', label: 'Calendar' },
            { value: 'list', label: 'List' },
          ]"
        />
      </div>

      <!-- Month Switcher (44px targets) -->
      <div class="bg-recessed rounded-full p-1 flex items-center justify-between">
        <button
          :disabled="isBeforeJoinMonth"
          @click="shiftMonth(-1)"
          class="h-11 w-11 rounded-full flex items-center justify-center text-ink hover:bg-surface active:scale-95 transition disabled:opacity-30"
          aria-label="Previous month"
        >
          <ChevronLeft class="w-4 h-4" />
        </button>
        <p class="text-[14.5px] font-medium text-ink">{{ monthLabel }}</p>
        <button
          :disabled="isCurrentMonth"
          @click="shiftMonth(1)"
          class="h-11 w-11 rounded-full flex items-center justify-center text-ink hover:bg-surface active:scale-95 transition disabled:opacity-30"
          aria-label="Next month"
        >
          <ChevronRight class="w-4 h-4" />
        </button>
      </div>

      <!-- Skeleton -->
      <div v-if="loading" class="space-y-4">
        <div class="card-surface p-5 space-y-4">
          <Skeleton class-name="h-8 w-36 rounded-lg" />
          <div class="grid grid-cols-4 gap-3">
            <Skeleton v-for="n in 4" :key="n" class-name="h-12 w-full rounded-lg" />
          </div>
        </div>
        <div class="card-surface p-5 grid grid-cols-7 gap-2">
          <Skeleton v-for="n in 28" :key="n" class-name="h-10 w-full rounded-xl" />
        </div>
      </div>

      <div v-else-if="error" role="alert" class="card-surface p-6 text-center text-[13.5px] text-danger-700">{{ error }}</div>

      <template v-else>
        <!-- Summary Card -->
        <section class="card-surface p-5 space-y-4">
          <div v-if="hasWageRates(auth.user)" class="flex items-baseline justify-between gap-3">
            <div>
              <p class="text-[12.5px] text-ink-2">Earned in {{ monthLabel.split(' ')[0] }}</p>
              <p class="text-[32px] font-light tracking-[-0.04em] text-ink tabular-nums leading-tight mt-0.5">
                {{ formatCurrency(totalEarned) }}
              </p>
            </div>
            <span class="text-[12.5px] font-medium text-brand-500 dark:text-accent-yellow tabular-nums">
              {{ presentCount }} {{ presentCount === 1 ? 'day' : 'days' }}
            </span>
          </div>

          <div
            :class="[
              'grid grid-cols-4 text-center tabular-nums',
              hasWageRates(auth.user) ? 'pt-4 border-t border-line' : '',
            ]"
          >
            <div>
              <p class="text-[20px] font-semibold tracking-[-0.03em] text-success-700">{{ presentCount }}</p>
              <p class="text-[12px] text-ink-2">Present</p>
            </div>
            <div>
              <p class="text-[20px] font-semibold tracking-[-0.03em] text-warn-700">{{ lateCount }}</p>
              <p class="text-[12px] text-ink-2">Late</p>
            </div>
            <div>
              <p class="text-[20px] font-semibold tracking-[-0.03em] text-warn-700">{{ halfCount }}</p>
              <p class="text-[12px] text-ink-2">Half</p>
            </div>
            <div>
              <p class="text-[20px] font-semibold tracking-[-0.03em] text-danger-700">{{ absentCount }}</p>
              <p class="text-[12px] text-ink-2">Absent</p>
            </div>
          </div>
        </section>

        <EmptyState
          v-if="!items.length"
          kind="history"
          title="No entries yet"
          message="Your daily attendance logs will appear here."
        />

        <!-- Calendar Heat-map (N3) -->
        <section v-else-if="viewMode === 'calendar'" class="card-surface p-4 space-y-3">
          <div class="grid grid-cols-7 gap-1.5 text-center">
            <span v-for="d in ['M', 'T', 'W', 'T', 'F', 'S', 'S']" :key="d" class="text-[11.5px] font-medium text-ink-3 py-1">
              {{ d }}
            </span>
            <template v-for="cell in calendarCells" :key="cell.key">
              <div v-if="cell.blank" />
              <button
                v-else
                type="button"
                :disabled="!cell.item"
                @click="cell.item && (selectedDay = cell.item)"
                :class="[
                  'min-h-[44px] rounded-xl text-[13px] tabular-nums flex flex-col items-center justify-center transition active:scale-95',
                  cellClass(cell),
                  cell.isToday ? 'ring-2 ring-brand-500 ring-offset-2 ring-offset-surface' : '',
                  cell.item ? 'cursor-pointer' : 'cursor-default',
                ]"
                :aria-label="cell.item ? `${formatDay(cell.item.day)}, ${cell.item.eval.status}` : `${cell.dateNum}`"
              >
                {{ cell.dateNum }}
              </button>
            </template>
          </div>

          <div class="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 pt-2 border-t border-line text-[11.5px] text-ink-2">
            <span class="inline-flex items-center gap-1.5"><span class="h-2.5 w-2.5 rounded-sm bg-success-500" />Present</span>
            <span class="inline-flex items-center gap-1.5"><span class="h-2.5 w-2.5 rounded-sm bg-warn-500" />Late / Half</span>
            <span class="inline-flex items-center gap-1.5"><span class="h-2.5 w-2.5 rounded-sm bg-danger-500" />Absent</span>
          </div>
        </section>

        <!-- List View -->
        <section v-else class="card-surface overflow-hidden divide-y divide-line">
          <div v-for="item in items" :key="item.key">
            <button
              type="button"
              :aria-expanded="item.record ? expandedKey === item.key : undefined"
              @click="toggleRow(item)"
              :class="[
                'w-full min-h-[58px] px-5 py-3 flex items-center gap-3 text-left transition',
                item.record ? 'hover:bg-recessed/40 active:bg-recessed cursor-pointer' : 'cursor-default',
              ]"
            >
              <div class="w-11 shrink-0 tabular-nums">
                <p class="text-[15.5px] font-medium text-ink leading-tight">{{ item.day.getDate() }}</p>
                <p class="text-[12px] text-ink-3">{{ weekdayFmt.format(item.day) }}</p>
              </div>

              <div class="min-w-0 flex-1">
                <p v-if="item.record" class="text-[13.5px] font-medium text-ink tabular-nums truncate">
                  {{ formatTime(item.record.checkIn.time) }}
                  <span class="text-ink-3 mx-1">→</span>
                  {{ item.record.checkOut ? formatTime(item.record.checkOut.time) : 'Active' }}
                </p>
                <p v-else class="text-[13px] text-ink-3">
                  {{ item.eval.status === DayStatus.weeklyOff ? 'Day off' : `${monthShortFmt.format(item.day)} ${item.day.getDate()} · No entry` }}
                </p>
              </div>

              <StatusBadge :status="item.eval.status" />
              <ChevronDown
                v-if="item.record"
                :class="[
                  'w-4 h-4 text-ink-3 shrink-0 transition-transform duration-250',
                  expandedKey === item.key ? 'rotate-180 text-ink' : '',
                ]"
              />
            </button>

            <div v-if="item.record" :class="['accordion', expandedKey === item.key ? 'open' : '']">
              <div class="accordion-inner">
                <div class="px-5 pb-3.5 pl-19 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-ink-2 tabular-nums">
                  <span v-if="item.record.checkIn.siteName">{{ item.record.checkIn.siteName }}</span>
                  <span v-if="item.record.checkOut">· {{ formatDuration(item.eval.workedMinutes) }}</span>
                  <span v-if="hasWageRates(auth.user) && item.wage.overtimeMinutes > 0" class="text-brand-500 dark:text-accent-yellow font-medium">
                    · OT {{ formatDuration(item.wage.overtimeMinutes) }}
                  </span>
                  <span v-if="hasWageRates(auth.user) && item.wage.totalPay > 0" class="font-semibold text-brand-500 dark:text-accent-yellow">
                    · {{ formatCurrency(item.wage.totalPay) }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </template>
    </main>

    <!-- Day detail bottom sheet -->
    <BaseModal
      v-if="selectedDay"
      max-width-class="max-w-sm"
      labelled-by="day-detail-title"
      @close="selectedDay = null"
    >
      <div class="px-6 pt-5 sm:pt-6 pb-3 flex items-center justify-between gap-2 border-b border-line">
        <div>
          <h2 id="day-detail-title" class="text-[18px] font-semibold tracking-[-0.025em] text-ink">
            {{ formatDay(selectedDay.day) }}
          </h2>
          <div class="mt-1">
            <StatusBadge :status="selectedDay.eval.status" />
          </div>
        </div>
        <button
          type="button"
          class="h-10 w-10 rounded-full flex items-center justify-center text-ink-3 hover:text-ink hover:bg-recessed transition"
          @click="selectedDay = null"
          aria-label="Close"
        >
          <X class="w-5 h-5" />
        </button>
      </div>

      <div class="px-6 py-4 space-y-4 text-[13.5px] tabular-nums max-h-[75vh] overflow-y-auto overscroll-contain safe-pb-5">
        <template v-if="selectedDay.record">
          <div v-if="selectedDay.record.checkIn.photoUrl" class="flex gap-3">
            <button
              type="button"
              class="h-24 w-24 rounded-2xl overflow-hidden bg-recessed shrink-0 active:scale-95 transition"
              @click="lightboxUrl = selectedDay.record.checkIn.photoUrl"
              aria-label="View check-in selfie"
            >
              <img
                :src="selectedDay.record.checkIn.photoUrl"
                alt="Check-in selfie"
                class="w-full h-full object-cover"
              />
            </button>
            <button
              v-if="selectedDay.record.checkOut?.photoUrl"
              type="button"
              class="h-24 w-24 rounded-2xl overflow-hidden bg-recessed shrink-0 active:scale-95 transition"
              @click="lightboxUrl = selectedDay.record.checkOut.photoUrl"
              aria-label="View check-out selfie"
            >
              <img
                :src="selectedDay.record.checkOut.photoUrl"
                alt="Check-out selfie"
                class="w-full h-full object-cover"
              />
            </button>
          </div>

          <div class="rounded-2xl bg-recessed px-4 py-2 divide-y divide-line">
            <div class="flex items-center justify-between py-2.5">
              <span class="text-ink-2">Check in</span>
              <span class="font-medium text-ink">{{ formatTime(selectedDay.record.checkIn.time) }} · {{ selectedDay.record.checkIn.siteName }}</span>
            </div>
            <div class="flex items-center justify-between py-2.5">
              <span class="text-ink-2">Check out</span>
              <span class="font-medium text-ink">{{ selectedDay.record.checkOut ? formatTime(selectedDay.record.checkOut.time) : 'Active' }}</span>
            </div>
            <div v-if="selectedDay.record.checkOut" class="flex items-center justify-between py-2.5">
              <span class="text-ink-2">Worked</span>
              <span class="font-medium text-ink">{{ formatDuration(selectedDay.eval.workedMinutes) }}</span>
            </div>
            <div v-if="hasWageRates(auth.user) && selectedDay.wage.overtimeMinutes > 0" class="flex items-center justify-between py-2.5">
              <span class="text-ink-2">Overtime</span>
              <span class="font-medium text-brand-500 dark:text-accent-yellow">{{ formatDuration(selectedDay.wage.overtimeMinutes) }}</span>
            </div>
            <div v-if="hasWageRates(auth.user)" class="flex items-center justify-between py-2.5">
              <span class="text-ink-2">Earned</span>
              <span class="font-semibold text-brand-500 dark:text-accent-yellow">{{ formatCurrency(selectedDay.wage.totalPay) }}</span>
            </div>
          </div>

          <div v-if="selectedDay.record.checkIn.workPhotoUrls?.length" class="space-y-2">
            <p class="text-[12px] font-medium text-ink-2">Work start photos</p>
            <div class="grid grid-cols-2 gap-2">
              <button
                v-for="(url, idx) in selectedDay.record.checkIn.workPhotoUrls"
                :key="`in_${idx}`"
                type="button"
                class="aspect-[4/3] rounded-xl overflow-hidden bg-recessed active:scale-95 transition"
                @click="lightboxUrl = url"
                :aria-label="`View work start photo ${idx + 1}`"
              >
                <img :src="url" :alt="`Work start photo ${idx + 1}`" class="w-full h-full object-cover" />
              </button>
            </div>
          </div>

          <div v-if="selectedDay.record.checkOut?.workPhotoUrls?.length" class="space-y-2">
            <p class="text-[12px] font-medium text-ink-2">Work completed photos</p>
            <div class="grid grid-cols-2 gap-2">
              <button
                v-for="(url, idx) in selectedDay.record.checkOut.workPhotoUrls"
                :key="`out_${idx}`"
                type="button"
                class="aspect-[4/3] rounded-xl overflow-hidden bg-recessed active:scale-95 transition"
                @click="lightboxUrl = url"
                :aria-label="`View work completed photo ${idx + 1}`"
              >
                <img :src="url" :alt="`Work completed photo ${idx + 1}`" class="w-full h-full object-cover" />
              </button>
            </div>
          </div>
        </template>
        <p v-else class="text-ink-2 py-4 text-center">No check-in recorded on this day.</p>
      </div>
    </BaseModal>

    <!-- Fullscreen photo lightbox -->
    <div
      v-if="lightboxUrl"
      class="fixed inset-0 z-[60] bg-black/92 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Photo preview"
      @click.self="lightboxUrl = null"
    >
      <button
        type="button"
        class="absolute top-4 right-4 h-10 w-10 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25 transition safe-top"
        aria-label="Close preview"
        @click="lightboxUrl = null"
      >
        <X class="w-5 h-5" />
      </button>
      <img :src="lightboxUrl" alt="Full size photo" class="max-w-full max-h-[85vh] rounded-2xl object-contain" />
    </div>
  </div>
</template>

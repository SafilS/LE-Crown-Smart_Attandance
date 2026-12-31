<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { CheckCircle2, ChevronDown } from 'lucide-vue-next';
import {
  DayStatus,
  calculateDayWage,
  dateKey,
  evaluateDay,
  formatCurrency,
  formatDay,
  formatDuration,
  formatTime,
  hasWageRates,
} from '@shared';
import { InstallBanner, Skeleton, StatusBadge, useNow } from '@shared-ui';
import { useAuthStore } from '../stores/auth.js';
import { useAttendanceStore } from '../stores/attendance.js';

const router = useRouter();
const auth = useAuthStore();
const attendance = useAttendanceStore();

const now = useNow(1000);
const detailsOpen = ref(false);
const weekRecords = ref([]);

const greeting = computed(() => {
  const h = now.value.getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
});

const firstName = computed(() => (auth.user?.name || '').trim().split(/\s+/)[0] || 'there');

const clockParts = computed(() => {
  const str = new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(now.value);
  const match = str.match(/^(\d{1,2}:\d{2})(:\d{2})\s*(.*)$/);
  if (!match) return { main: str, seconds: '', period: '' };
  return { main: match[1], seconds: match[2], period: match[3].toUpperCase() };
});

const record = computed(() => attendance.todayRecord);
const shift = computed(() => attendance.myShift);
const sites = computed(() => attendance.mySites);
const done = computed(() => Boolean(record.value?.checkOut));
const pendingReview = computed(() => Boolean(record.value?.flagged && !record.value?.reviewed));

const evaluation = computed(() => evaluateDay(record.value, shift.value, { day: now.value, now: now.value }));
const wage = computed(() => calculateDayWage(evaluation.value, auth.user));

const shiftContextLine = computed(() => {
  if (!shift.value) return '';
  if (done.value) return `Shift completed · ${shift.value.start} – ${shift.value.end}`;
  const [sh, sm] = shift.value.start.split(':').map(Number);
  const [eh, em] = shift.value.end.split(':').map(Number);
  const startDt = new Date(now.value);
  startDt.setHours(sh, sm, 0, 0);
  const endDt = new Date(now.value);
  endDt.setHours(eh, em, 0, 0);
  const minsToStart = Math.round((startDt - now.value) / 60000);
  const minsToEnd = Math.round((endDt - now.value) / 60000);
  if (!record.value) {
    if (minsToStart > 0 && minsToStart <= 180) return `Starts at ${shift.value.start} · in ${formatDuration(minsToStart)}`;
    if (minsToStart < 0 && minsToEnd > 0) return `Shift started at ${shift.value.start}`;
    return `${shift.value.name} · ${shift.value.start} – ${shift.value.end}`;
  }
  if (minsToEnd > 0) return `Shift ends at ${shift.value.end} · ${formatDuration(minsToEnd)} left`;
  return `Past shift end (${shift.value.end})`;
});

const detailsSummary = computed(() => {
  const parts = [shift.value ? shift.value.name : 'No shift'];
  if (hasWageRates(auth.user)) parts.push(`${formatCurrency(auth.user.dailyWage)}/day`);
  return parts.join(' · ');
});

const heroStatus = computed(() => {
  if (done.value) return { label: 'Done for today', dot: 'bg-accent-yellow', text: 'text-accent-yellow' };
  if (record.value) return { label: 'On the clock', dot: 'bg-accent-yellow animate-pulse', text: 'text-accent-yellow' };
  return { label: 'Ready', dot: 'bg-white/50', text: 'text-white/80' };
});

const joinedKey = computed(() =>
  auth.user?.createdAt ? dateKey(new Date(auth.user.createdAt)) : null,
);

// Compact 7-day strip (Mon–Sun of current week)
const weekDays = computed(() => {
  const today = new Date(now.value);
  const jsDay = today.getDay(); // 0=Sun..6=Sat
  const offset = jsDay === 0 ? -6 : 1 - jsDay;
  const mon = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
  const byDate = new Map(weekRecords.value.map((r) => [r.date, r]));
  const labels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const todayK = dateKey(today);

  return labels.map((label, i) => {
    const d = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i);
    const k = dateKey(d);
    const isFuture = k > todayK;
    const rec = k === todayK ? record.value || byDate.get(k) || null : byDate.get(k) || null;
    const isBeforeJoin = Boolean(joinedKey.value && k < joinedKey.value && !rec);
    const ev = isFuture || isBeforeJoin ? null : evaluateDay(rec, shift.value, { day: d, now: now.value });
    return { key: k, label, isToday: k === todayK, isFuture, isBeforeJoin, status: ev?.status || null };
  });
});

function dotClass(day) {
  if (day.isFuture || day.isBeforeJoin) return 'bg-recessed';
  switch (day.status) {
    case DayStatus.present:
    case DayStatus.inProgress:
      return 'bg-success-500';
    case DayStatus.late:
    case DayStatus.halfDay:
      return 'bg-warn-500';
    case DayStatus.absent:
      return 'bg-danger-500';
    default:
      return 'bg-recessed';
  }
}

onMounted(async () => {
  try {
    const cur = await attendance.fetchMonth(now.value.getFullYear(), now.value.getMonth());
    weekRecords.value = cur;
  } catch {
    // non-blocking decorative strip
  }
});
</script>

<template>
  <div class="min-h-screen bg-canvas flex flex-col safe-top">
    <main class="flex-1 w-full max-w-md mx-auto px-5 pt-7 pb-8 space-y-5">
      <InstallBanner />

      <!-- Personal Greeting -->
      <div class="flex items-center justify-between gap-3 px-0.5">
        <div class="min-w-0">
          <p class="text-[11px] uppercase tracking-[0.18em] text-ink-3 font-medium">
            {{ formatDay(now) }}
          </p>
          <h1 class="font-display text-[32px] font-semibold tracking-[-0.01em] text-ink leading-[1.08] truncate mt-0.5">
            {{ greeting }}, {{ firstName }}
          </h1>
        </div>
        <router-link
          to="/profile"
          class="h-11 w-11 rounded-full bg-hero text-accent-yellow border border-accent-yellow/30 flex items-center justify-center text-[14px] font-semibold shrink-0 overflow-hidden shadow-[0_8px_20px_-8px_rgba(253,224,71,0.35)] active:scale-95 transition"
          aria-label="Open profile"
        >
          <img
            v-if="auth.user?.faceUrl"
            :src="auth.user.faceUrl"
            :alt="auth.user.name"
            class="w-full h-full object-cover"
          />
          <span v-else>{{ (auth.user?.name || 'S').charAt(0).toUpperCase() }}</span>
        </router-link>
      </div>

      <!-- Obsidian Showroom Timepiece -->
      <section class="card-hero p-6 sm:p-7 space-y-6 relative overflow-hidden">
        <div
          aria-hidden="true"
          class="pointer-events-none absolute top-0 inset-x-0 atelier-divider opacity-80"
        />
        <div class="flex items-center justify-between gap-2">
          <span :class="['inline-flex items-center gap-2 text-[12px] uppercase tracking-[0.12em] font-semibold', heroStatus.text]">
            <span :class="['h-2 w-2 rounded-full', heroStatus.dot]" aria-hidden="true" />
            {{ heroStatus.label }}
          </span>
          <span v-if="shift" class="px-2.5 py-1 rounded-full bg-white/6 border border-accent-yellow/20 text-[11.5px] text-accent-yellow/90 tabular-nums">
            {{ shift.start }} – {{ shift.end }}
          </span>
        </div>

        <div class="space-y-2">
          <div class="flex items-baseline gap-1.5 tabular-nums">
            <span class="text-[54px] sm:text-[60px] font-light tracking-[-0.045em] leading-none text-white">
              {{ clockParts.main }}
            </span>
            <span class="text-[21px] font-light text-accent-yellow/75 leading-none">
              {{ clockParts.seconds }}
            </span>
            <span class="text-[12px] font-semibold tracking-[0.1em] text-accent-yellow ml-1.5">
              {{ clockParts.period }}
            </span>
          </div>
          <p v-if="shiftContextLine" class="text-[13px] text-white/65 tabular-nums">
            {{ shiftContextLine }}
          </p>
        </div>

        <!-- Clear action semantics -->
        <div>
          <Skeleton v-if="attendance.loadingToday" class-name="h-[54px] w-full rounded-full opacity-20" />

          <!-- Completed status panel -->
          <div
            v-else-if="done"
            class="rounded-2xl bg-accent-yellow/12 border border-accent-yellow/30 px-4 py-3.5 flex items-center justify-between gap-3"
          >
            <div class="flex items-center gap-2.5 min-w-0">
              <CheckCircle2 class="w-5 h-5 text-accent-yellow shrink-0" :stroke-width="1.9" />
              <div class="min-w-0">
                <p class="text-[14px] font-semibold text-white leading-tight">You're all set for today</p>
                <p class="text-[12px] text-white/75 tabular-nums mt-0.5">
                  Worked {{ formatDuration(evaluation.workedMinutes) }}
                  <template v-if="evaluation.overtimeMinutes > 0"> · OT {{ formatDuration(evaluation.overtimeMinutes) }}</template>
                </p>
              </div>
            </div>
            <span v-if="hasWageRates(auth.user)" class="text-[14px] font-semibold text-accent-yellow tabular-nums shrink-0">
              {{ formatCurrency(wage.totalPay) }}
            </span>
          </div>

          <button
            v-else
            type="button"
            @click="router.push('/punch')"
            :class="[
              'w-full h-[54px] rounded-full text-[15px] font-semibold tracking-[-0.01em] inline-flex items-center justify-center transition active:scale-[0.985]',
              !record
                ? 'bg-accent-yellow text-[#090A0C] hover:bg-accent-yellow-strong shadow-[0_14px_30px_-10px_rgba(253,224,71,0.52)]'
                : 'bg-amber-400 text-[#090A0C] hover:bg-amber-300 shadow-[0_14px_30px_-10px_rgba(251,191,36,0.48)]',
            ]"
          >
            {{ !record ? 'Check in' : 'Check out' }}
          </button>
        </div>
      </section>

      <div
        v-if="attendance.todayError"
        role="alert"
        class="rounded-2xl bg-danger-50 px-4 py-3 text-[13px] text-danger-700 text-center font-medium"
      >
        {{ attendance.todayError }}
      </div>

      <!-- Today Summary / Skeleton -->
      <section v-else-if="attendance.loadingToday" class="card-surface p-5 space-y-3">
        <Skeleton class-name="h-4 w-28 rounded-md" />
        <Skeleton class-name="h-6 w-48 rounded-md" />
      </section>

      <section v-else class="card-surface px-5 py-4 space-y-3.5">
        <p v-if="!record" class="text-[14px] text-ink-2 text-center py-1">
          Ready whenever you arrive.
        </p>

        <template v-else>
          <div class="flex items-center justify-between gap-3">
            <div class="min-w-0">
              <p class="text-[12px] text-ink-3">Today</p>
              <p class="text-[17px] font-medium text-ink tabular-nums mt-0.5 tracking-[-0.02em]">
                {{ formatTime(record.checkIn.time) }}
                <span class="text-ink-3 mx-1">→</span>
                {{ record.checkOut ? formatTime(record.checkOut.time) : 'Active' }}
              </p>
            </div>
            <StatusBadge :status="evaluation.status" />
          </div>

          <div
            v-if="done || hasWageRates(auth.user)"
            class="flex items-center justify-between gap-3 pt-3 border-t border-line text-[13px] tabular-nums"
          >
            <span class="text-ink-2 truncate">
              <template v-if="done">
                Worked <span class="text-ink font-medium">{{ formatDuration(evaluation.workedMinutes) }}</span>
              </template>
              <template v-else>
                {{ record.checkIn.siteName }}
              </template>
              <template v-if="evaluation.overtimeMinutes > 0">
                · <span class="text-brand-500 dark:text-accent-yellow font-medium">OT {{ formatDuration(evaluation.overtimeMinutes) }}</span>
              </template>
            </span>
            <span v-if="hasWageRates(auth.user)" class="font-semibold text-brand-500 dark:text-accent-yellow shrink-0">
              {{ formatCurrency(wage.totalPay) }}
            </span>
          </div>

          <p
            v-if="pendingReview"
            role="status"
            class="text-[12.5px] text-warn-700 bg-warn-50 rounded-xl px-3.5 py-2.5 text-center"
          >
            Saved — waiting on a quick check from your admin.
          </p>
        </template>
      </section>

      <!-- Compact This Week Strip (N2) -->
      <section class="card-surface px-5 py-4 space-y-3">
        <div class="flex items-center justify-between">
          <p class="text-[13px] font-medium text-ink">This week</p>
          <router-link to="/history" class="text-[12.5px] font-medium text-brand-500 dark:text-accent-yellow hover:underline">
            See month
          </router-link>
        </div>
        <div class="grid grid-cols-7 gap-2 text-center">
          <div v-for="day in weekDays" :key="day.key" class="flex flex-col items-center gap-1.5">
            <span
              :class="[
                'text-[11.5px] font-medium',
                day.isToday ? 'text-ink font-semibold' : 'text-ink-3',
              ]"
            >
              {{ day.label }}
            </span>
            <span
              :class="[
                'h-2.5 w-2.5 rounded-full transition-colors',
                dotClass(day),
                day.isToday ? 'ring-2 ring-brand-500/35 ring-offset-2 ring-offset-surface' : '',
              ]"
              :title="day.status || 'Upcoming'"
            />
          </div>
        </div>
      </section>

      <!-- Accessible Collapsible Shift & Pay -->
      <section class="card-surface overflow-hidden">
        <button
          type="button"
          :aria-expanded="detailsOpen"
          aria-controls="home-shift-details"
          @click="detailsOpen = !detailsOpen"
          class="w-full min-h-[56px] px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-recessed/50 active:bg-recessed transition"
        >
          <div class="min-w-0">
            <p class="text-[14px] font-medium text-ink">Shift & pay</p>
            <p class="text-[12.5px] text-ink-3 truncate mt-0.5 tabular-nums">{{ detailsSummary }}</p>
          </div>
          <ChevronDown
            :class="[
              'w-4 h-4 text-ink-3 shrink-0 transition-transform duration-250',
              detailsOpen ? 'rotate-180 text-ink' : '',
            ]"
          />
        </button>

        <div id="home-shift-details" :class="['accordion', detailsOpen ? 'open' : '']">
          <div class="accordion-inner">
            <div class="px-5 pb-4 pt-1 border-t border-line space-y-3 text-[13.5px]">
              <div class="flex items-center justify-between pt-2">
                <span class="text-ink-2">Shift</span>
                <span class="text-ink font-medium tabular-nums">
                  {{ shift ? `${shift.name} · ${shift.start}–${shift.end}` : 'None' }}
                </span>
              </div>

              <div class="flex items-center justify-between gap-4">
                <span class="text-ink-2 shrink-0">Sites</span>
                <span class="text-ink font-medium truncate text-right">
                  {{ sites.length ? sites.map((s) => s.name).join(', ') : 'Any configured site' }}
                </span>
              </div>

              <div v-if="hasWageRates(auth.user)" class="flex items-center justify-between gap-4">
                <span class="text-ink-2 shrink-0">Rates</span>
                <span class="text-ink font-medium tabular-nums text-right">
                  {{ formatCurrency(auth.user.dailyWage / 2) }} half · {{ formatCurrency(auth.user.dailyWage / 8) }}/hr
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  </div>
</template>

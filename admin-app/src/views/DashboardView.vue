<script setup>
import { ref, computed, nextTick, watch, onMounted, onBeforeUnmount } from 'vue';
import { useRouter } from 'vue-router';
import { Flag, X, ChevronRight } from 'lucide-vue-next';
import {
  DayStatus,
  buildRows,
  dateKey,
  dateOnly,
  filterBySite,
  formatCompactCurrency,
  formatCurrency,
  formatDay,
  formatDuration,
  formatTime,
  hasWageRates,
  isAttended,
  summarizeBySite,
} from '@shared';
import {
  EmptyState,
  SegmentedControl,
  Skeleton,
  StatusBadge,
  useNow,
} from '@shared-ui';
import { useAuthStore } from '../stores/auth.js';
import { useAdminStore } from '../stores/admin.js';
import SelfieThumb from '../components/SelfieThumb.vue';
import SiteMap from '../components/SiteMap.vue';
import WeekChart from '../components/WeekChart.vue';
import AttendanceDetailModal from '../components/AttendanceDetailModal.vue';

const router = useRouter();
const auth = useAuthStore();
const admin = useAdminStore();

// B1 fix: reactive clock that ticks every 15s (updates across midnight automatically)
const now = useNow(15000);

const selectedSiteId = ref(null);
const mobileTab = ref('team');
const mobileTabTransition = ref('step-forward');
const mobileMapRef = ref(null);
const records = ref([]);
const loadingRecords = ref(true);
const recordsError = ref('');
const detailRecord = ref(null);
let timer = null;

const tabOrder = ['team', 'sites', 'insights'];

const greeting = computed(() => {
  const h = now.value.getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
});
const firstName = computed(() => (auth.user?.name || 'Admin').trim().split(/\s+/)[0]);

const weekStart = computed(() => {
  const d = dateOnly(now.value);
  d.setDate(d.getDate() - 6);
  return d;
});

const todayKey = computed(() => dateKey(now.value));

// I6: Live "Updated Xs ago" caption
const lastUpdatedText = computed(() => {
  if (!admin.lastUpdatedAt) return 'Syncing…';
  const sec = Math.max(0, Math.round((now.value - admin.lastUpdatedAt) / 1000));
  if (sec < 10) return 'Updated just now';
  if (sec < 60) return `Updated ${sec}s ago`;
  return `Updated ${Math.floor(sec / 60)}m ago`;
});

async function loadRecords() {
  recordsError.value = '';
  try {
    records.value = await admin.fetchAttendanceRange(dateKey(weekStart.value), dateKey(now.value));
  } catch (e) {
    recordsError.value = e.message || 'Could not load attendance.';
  } finally {
    loadingRecords.value = false;
  }
}

watch(todayKey, () => {
  loadRecords();
});

onMounted(() => {
  loadRecords();
  timer = setInterval(loadRecords, 45000);
});
onBeforeUnmount(() => clearInterval(timer));

const validSelectedSiteId = computed(() =>
  admin.sites.some((s) => s.id === selectedSiteId.value) ? selectedSiteId.value : null,
);
const selectedSite = computed(
  () => admin.sites.find((s) => s.id === validSelectedSiteId.value) || null,
);

const weekAll = computed(() =>
  buildRows({
    employees: admin.employees,
    records: records.value,
    shifts: admin.shifts,
    from: weekStart.value,
    to: now.value,
    now: now.value,
  }),
);
const todayAll = computed(() => weekAll.value.filter((r) => r.dateKey === todayKey.value));
const siteSummaries = computed(() => summarizeBySite(admin.sites, todayAll.value, weekAll.value));

const week = computed(() =>
  validSelectedSiteId.value ? filterBySite(weekAll.value, validSelectedSiteId.value) : weekAll.value,
);
const today = computed(() =>
  validSelectedSiteId.value ? filterBySite(todayAll.value, validSelectedSiteId.value) : todayAll.value,
);

const visibleSites = computed(() => (selectedSite.value ? [selectedSite.value] : admin.sites));
const scheduledCount = computed(
  () => today.value.filter((r) => r.eval.status !== DayStatus.weeklyOff).length,
);
const presentCount = computed(() => today.value.filter((r) => isAttended(r.eval.status)).length);
const presentPct = computed(() => (scheduledCount.value ? Math.min(100, Math.round((presentCount.value / scheduledCount.value) * 100)) : 0));
const lateCount = computed(() => today.value.filter((r) => r.eval.status === DayStatus.late).length);
const absentCount = computed(() => today.value.filter((r) => r.eval.status === DayStatus.absent).length);
const pendingCount = computed(() =>
  validSelectedSiteId.value
    ? admin.pendingReviews.filter((r) => r.checkIn.siteId === validSelectedSiteId.value).length
    : admin.pendingReviews.length,
);
const todayWageTotal = computed(() => today.value.reduce((s, r) => s + r.wage.totalPay, 0));
const weekWageTotal = computed(() => week.value.reduce((s, r) => s + r.wage.totalPay, 0));

// D1: SVG ring gauge geometry
const ringRadius = 38;
const ringCircumference = 2 * Math.PI * ringRadius;
const ringOffset = computed(() => ringCircumference * (1 - presentPct.value / 100));

// B3 fix: OR instead of AND so empty state never flashes while records are loading
const isLoading = computed(() => loadingRecords.value || admin.loadingCore);

const mobileTabOptions = computed(() => {
  const opts = [{ value: 'team', label: 'Team' }];
  if (siteSummaries.value.length) opts.push({ value: 'sites', label: 'Sites' });
  opts.push({ value: 'insights', label: 'Insights' });
  return opts;
});

const mapPins = computed(() =>
  today.value
    .filter((r) => r.record)
    .map((r) => ({
      lat: r.record.checkIn.lat,
      lng: r.record.checkIn.lng,
      label: `${r.employee.name} · ${formatTime(r.record.checkIn.time)}`,
      color: r.record.flagged ? '#D97706' : '#059669',
    })),
);

function toggleSite(id) {
  selectedSiteId.value = validSelectedSiteId.value === id ? null : id;
}

async function setMobileTab(tab) {
  if (tab === mobileTab.value) return;
  mobileTabTransition.value = tabOrder.indexOf(tab) > tabOrder.indexOf(mobileTab.value) ? 'step-forward' : 'step-back';
  mobileTab.value = tab;
  if (tab === 'insights') {
    await nextTick();
    setTimeout(() => mobileMapRef.value?.invalidate(), 290);
  }
}

function onCloseDetail() {
  detailRecord.value = null;
  loadRecords();
}
</script>

<template>
  <div class="space-y-5">
    <!-- Greeting + Live Status Indicator -->
    <div class="px-0.5 flex flex-wrap items-end justify-between gap-2">
      <div>
        <p class="text-[11px] uppercase tracking-[0.18em] text-ink-3 font-medium">
          {{ formatDay(now) }}
        </p>
        <h2 class="font-display text-[30px] sm:text-[36px] font-semibold tracking-[-0.015em] text-ink leading-[1.08] mt-0.5">
          {{ greeting }}, {{ firstName }}
        </h2>
      </div>
      <div class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface border border-line text-[11.5px] text-ink-2 tabular-nums">
        <span class="relative flex h-2 w-2" aria-hidden="true">
          <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent-yellow opacity-60" />
          <span class="relative inline-flex rounded-full h-2 w-2 bg-success-500 dark:bg-accent-yellow" />
        </span>
        <span>{{ lastUpdatedText }}</span>
      </div>
    </div>

    <div
      v-if="recordsError"
      role="alert"
      class="p-3.5 rounded-2xl bg-danger-50 text-danger-700 text-[13.5px] font-medium"
    >
      {{ recordsError }}
    </div>

    <!-- Executive Attendance Monolith with Luminous Ring Gauge -->
    <section class="card-hero p-6 sm:p-7 space-y-5 relative overflow-hidden">
      <div
        aria-hidden="true"
        class="pointer-events-none absolute top-0 inset-x-0 atelier-divider opacity-80"
      />
      <div class="flex items-center justify-between gap-5">
        <div class="space-y-1.5 min-w-0">
          <p class="text-[11px] uppercase tracking-[0.18em] text-white/60 font-medium">Present today</p>
          <p class="text-[44px] sm:text-[48px] font-light tracking-[-0.045em] leading-none tabular-nums">
            {{ presentCount }}<span class="text-white/32 text-[26px] sm:text-[28px]"> / {{ scheduledCount }}</span>
          </p>
          <button
            v-if="pendingCount > 0"
            type="button"
            @click="router.push('/review')"
            class="mt-2 inline-flex items-center gap-1.5 px-3 min-h-[32px] rounded-full bg-accent-yellow/18 border border-accent-yellow/25 text-accent-yellow text-[12px] font-semibold hover:bg-accent-yellow/28 active:scale-95 transition"
          >
            <Flag class="w-3.5 h-3.5" />
            {{ pendingCount }} to review
          </button>
        </div>

        <!-- Ring Gauge -->
        <div
          class="relative w-24 h-24 shrink-0 flex items-center justify-center"
          role="progressbar"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-valuenow="presentPct"
          :aria-label="`${presentPct}% present today`"
        >
          <svg class="w-24 h-24 -rotate-90 drop-shadow-[0_0_10px_rgba(253,224,71,0.32)]" viewBox="0 0 92 92">
            <circle
              cx="46"
              cy="46"
              :r="ringRadius"
              stroke="rgba(255,255,255,0.12)"
              stroke-width="6"
              fill="none"
            />
            <circle
              cx="46"
              cy="46"
              :r="ringRadius"
              stroke="#FDE047"
              stroke-width="6"
              stroke-linecap="round"
              fill="none"
              :stroke-dasharray="ringCircumference"
              :stroke-dashoffset="ringOffset"
              style="transition: stroke-dashoffset 700ms cubic-bezier(0.22, 1, 0.36, 1)"
            />
          </svg>
          <span class="absolute text-[18px] font-semibold tabular-nums text-accent-yellow">{{ presentPct }}%</span>
        </div>
      </div>

      <!-- Segmented Status Bar -->
      <div class="h-1.5 w-full rounded-full bg-white/10 overflow-hidden flex" aria-hidden="true">
        <div
          v-if="scheduledCount"
          class="h-full bg-emerald-400 transition-all duration-500"
          :style="{ width: `${Math.max(0, ((presentCount - lateCount) / scheduledCount) * 100)}%` }"
        />
        <div
          v-if="scheduledCount && lateCount"
          class="h-full bg-amber-400 transition-all duration-500"
          :style="{ width: `${(lateCount / scheduledCount) * 100}%` }"
        />
        <div
          v-if="scheduledCount && absentCount"
          class="h-full bg-rose-400 transition-all duration-500"
          :style="{ width: `${(absentCount / scheduledCount) * 100}%` }"
        />
      </div>

      <div class="grid grid-cols-3 gap-3 text-[12.5px] tabular-nums">
        <div>
          <p class="text-white/55">Late</p>
          <p class="text-[19px] font-medium text-white mt-0.5">{{ lateCount }}</p>
        </div>
        <div>
          <p class="text-white/55">Absent</p>
          <p class="text-[19px] font-medium text-white mt-0.5">{{ absentCount }}</p>
        </div>
        <button
          type="button"
          @click="router.push('/review')"
          class="text-left hover:opacity-80 transition rounded-lg"
        >
          <p class="text-white/55">Review</p>
          <p class="text-[19px] font-medium mt-0.5" :class="pendingCount > 0 ? 'text-accent-yellow' : 'text-white'">
            {{ pendingCount }}
          </p>
        </button>
      </div>

      <div class="pt-4 border-t border-white/10 flex items-center justify-between gap-3 text-[13px] tabular-nums">
        <span class="text-white/65">
          Today <span class="text-accent-yellow font-semibold ml-1">{{ formatCompactCurrency(todayWageTotal) }}</span>
        </span>
        <span class="text-white/65">
          7 days <span class="text-accent-yellow font-semibold ml-1">{{ formatCompactCurrency(weekWageTotal) }}</span>
        </span>
      </div>
    </section>

    <!-- Site Filter Pills (44px touch target) -->
    <div
      v-if="admin.sites.length > 1"
      class="flex overflow-x-auto no-scrollbar gap-2 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap"
    >
      <button
        @click="selectedSiteId = null"
        :class="[
          'shrink-0 px-4 min-h-[40px] rounded-full text-[13px] font-medium transition active:scale-95',
          !validSelectedSiteId
            ? 'bg-hero text-accent-yellow border border-accent-yellow/25'
            : 'bg-surface border border-line text-ink-2 hover:text-ink',
        ]"
      >
        All sites
      </button>
      <button
        v-for="s in admin.sites"
        :key="s.id"
        @click="toggleSite(s.id)"
        :class="[
          'shrink-0 px-4 min-h-[40px] rounded-full text-[13px] font-medium transition active:scale-95',
          validSelectedSiteId === s.id
            ? 'bg-hero text-accent-yellow border border-accent-yellow/25'
            : 'bg-surface border border-line text-ink-2 hover:text-ink',
        ]"
      >
        {{ s.name }}
      </button>
    </div>

    <!-- Mobile Tab Switcher (< lg) -->
    <div class="lg:hidden">
      <SegmentedControl
        :model-value="mobileTab"
        :options="mobileTabOptions"
        aria-label="Dashboard sections"
        @update:model-value="setMobileTab"
      />
    </div>

    <!-- Mobile Tabbed Content -->
    <div class="lg:hidden">
      <Transition :name="mobileTabTransition" mode="out-in">
        <div v-if="mobileTab === 'team'" key="team">
          <div v-if="isLoading" class="card-surface p-4 space-y-3">
            <div v-for="n in 4" :key="n" class="flex items-center gap-3">
              <Skeleton class-name="w-11 h-11 rounded-xl shrink-0" />
              <div class="flex-1 space-y-2">
                <Skeleton class-name="h-4 w-32 rounded-md" />
                <Skeleton class-name="h-3 w-44 rounded-md" />
              </div>
            </div>
          </div>

          <EmptyState
            v-else-if="!today.length"
            kind="team"
            :title="selectedSite ? `No one at ${selectedSite.name}` : 'No employees yet'"
            message="Add team members to start tracking attendance."
          />

          <div v-else class="card-surface overflow-hidden divide-y divide-line">
            <button
              v-for="r in today"
              :key="`m_${r.employee.uid}`"
              type="button"
              @click="r.record && (detailRecord = r.record)"
              :class="[
                'w-full min-h-[64px] px-4 py-3 flex items-center gap-3 text-left transition',
                r.record ? 'hover:bg-recessed/40 active:bg-recessed cursor-pointer' : 'cursor-default',
              ]"
            >
              <SelfieThumb :src="r.record?.checkIn.photoUrl" :alt="r.employee.name" size-class="w-11 h-11" />
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2">
                  <p class="text-[14.5px] font-medium text-ink truncate flex-1">{{ r.employee.name }}</p>
                  <Flag v-if="r.record && r.record.flagged && !r.record.reviewed" class="w-3.5 h-3.5 text-warn-500 shrink-0" aria-label="Flagged for review" />
                  <StatusBadge :status="r.eval.status" />
                </div>
                <p class="text-[12.5px] text-ink-2 tabular-nums truncate mt-0.5">
                  <template v-if="r.record">
                    {{ formatTime(r.record.checkIn.time) }} → {{ r.record.checkOut ? formatTime(r.record.checkOut.time) : 'Active' }}
                  </template>
                  <template v-else>Not checked in</template>
                  <template v-if="hasWageRates(r.employee)">
                    · <span class="text-brand-500 dark:text-accent-yellow font-medium">{{ formatCurrency(r.wage.totalPay) }}</span>
                  </template>
                </p>
              </div>
              <ChevronRight v-if="r.record" class="w-4 h-4 text-ink-3 shrink-0" />
            </button>
          </div>
        </div>

        <div v-else-if="mobileTab === 'sites'" key="sites" class="space-y-3">
          <div v-if="validSelectedSiteId" class="flex justify-end px-1">
            <button @click="selectedSiteId = null" class="inline-flex items-center gap-1 text-[12.5px] font-medium text-brand-500 min-h-[36px]">
              <X class="w-3.5 h-3.5" /> Show all sites
            </button>
          </div>
          <button
            v-for="s in siteSummaries"
            :key="s.site.id"
            type="button"
            @click="toggleSite(s.site.id)"
            :class="[
              'w-full text-left card-surface p-4.5 space-y-3 transition active:scale-[0.99]',
              validSelectedSiteId === s.site.id ? 'ring-2 ring-brand-500/35' : '',
            ]"
          >
            <div class="flex items-center justify-between gap-3">
              <div class="min-w-0">
                <p class="text-[15px] font-medium text-ink truncate">{{ s.site.name }}</p>
                <p class="text-[12.5px] text-ink-2 tabular-nums mt-0.5">Today {{ formatCurrency(s.todayWage) }}</p>
              </div>
              <span class="text-[14px] font-semibold text-success-700 tabular-nums">{{ s.attended }}/{{ s.scheduled }}</span>
            </div>
            <div class="h-1.5 w-full rounded-full bg-recessed overflow-hidden">
              <div
                class="h-full bg-brand-500 dark:bg-accent-yellow rounded-full transition-[width] duration-500"
                :style="{ width: `${s.scheduled ? Math.min(100, (s.attended / s.scheduled) * 100) : 0}%` }"
              />
            </div>
          </button>
        </div>

        <div v-else key="insights" class="space-y-4">
          <div class="card-surface p-3 space-y-2.5">
            <SiteMap
              ref="mobileMapRef"
              :key="validSelectedSiteId || 'all'"
              :sites="visibleSites"
              :pins="mapPins"
              height-class="h-64"
            />
            <!-- A5 / D3 Map Legend -->
            <div class="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-[12px] text-ink-2">
              <span class="inline-flex items-center gap-1.5"><span class="h-2.5 w-2.5 rounded-sm bg-brand-500 dark:bg-accent-yellow" />Site</span>
              <span class="inline-flex items-center gap-1.5"><span class="h-2.5 w-2.5 rounded-full bg-success-500" />Checked in</span>
              <span class="inline-flex items-center gap-1.5"><span class="h-2.5 w-2.5 rounded-full bg-warn-500" />Flagged</span>
            </div>
          </div>
          <div class="card-surface p-5 space-y-3">
            <h3 class="text-[15px] font-medium text-ink">Last 7 days</h3>
            <WeekChart :rows="week" :from="weekStart" />
          </div>
        </div>
      </Transition>
    </div>

    <!-- N6: Desktop / Small-Laptop 2-Column Layout starting at lg (1024px+) -->
    <div class="hidden lg:grid grid-cols-12 gap-5 items-start">
      <div class="lg:col-span-7 space-y-5">
        <div class="card-surface overflow-hidden">
          <div class="px-5 py-4 border-b border-line flex items-center justify-between gap-2">
            <h3 class="text-[15px] font-semibold text-ink">Today's team</h3>
            <span v-if="selectedSite" class="text-[12.5px] font-medium text-brand-500">
              {{ selectedSite.name }}
            </span>
          </div>

          <div v-if="isLoading" class="p-5 space-y-3">
            <Skeleton v-for="n in 5" :key="n" class-name="h-10 w-full rounded-lg" />
          </div>

          <div v-else-if="!today.length" class="p-10 text-center text-[13.5px] text-ink-2">
            {{ selectedSite ? `No one scheduled at ${selectedSite.name}.` : 'Add your first employee to begin.' }}
          </div>

          <div v-else class="overflow-x-auto">
            <table class="w-full text-[13.5px] text-left">
              <thead class="text-[12px] font-medium text-ink-3 border-b border-line">
                <tr>
                  <th class="px-5 py-3">Employee</th>
                  <th class="px-4 py-3">Status</th>
                  <th class="px-4 py-3">In</th>
                  <th class="px-4 py-3">Out</th>
                  <th class="px-4 py-3 text-right">Wage</th>
                  <th class="px-4 py-3">Selfie</th>
                  <th class="px-3 py-3"><span class="sr-only">Flag</span></th>
                </tr>
              </thead>
              <tbody class="divide-y divide-line">
                <tr
                  v-for="r in today"
                  :key="r.employee.uid"
                  @click="r.record && (detailRecord = r.record)"
                  :class="['transition', r.record ? 'hover:bg-recessed/45 cursor-pointer' : '']"
                >
                  <td class="px-5 py-3 font-medium text-ink whitespace-nowrap">{{ r.employee.name }}</td>
                  <td class="px-4 py-3"><StatusBadge :status="r.eval.status" /></td>
                  <td class="px-4 py-3 text-ink-2 tabular-nums whitespace-nowrap">{{ r.record ? formatTime(r.record.checkIn.time) : '–' }}</td>
                  <td class="px-4 py-3 text-ink-2 tabular-nums whitespace-nowrap">{{ r.record?.checkOut ? formatTime(r.record.checkOut.time) : '–' }}</td>
                  <td class="px-4 py-3 text-right font-medium text-ink tabular-nums whitespace-nowrap">
                    {{ hasWageRates(r.employee) ? formatCurrency(r.wage.totalPay) : '–' }}
                  </td>
                  <td class="px-4 py-3">
                    <SelfieThumb :src="r.record?.checkIn.photoUrl" :alt="r.employee.name" size-class="w-9 h-9" />
                  </td>
                  <td class="px-3 py-3">
                    <Flag v-if="r.record && r.record.flagged && !r.record.reviewed" class="w-4 h-4 text-warn-500" aria-label="Needs review" />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <section v-if="siteSummaries.length" class="grid grid-cols-2 gap-4">
          <button
            v-for="s in siteSummaries"
            :key="s.site.id"
            type="button"
            @click="toggleSite(s.site.id)"
            :class="[
              'text-left card-surface p-5 space-y-3 transition hover:-translate-y-0.5',
              validSelectedSiteId === s.site.id ? 'ring-2 ring-brand-500/35' : '',
            ]"
          >
            <div class="flex items-center justify-between gap-2.5">
              <div class="min-w-0">
                <p class="text-[14.5px] font-medium text-ink truncate">{{ s.site.name }}</p>
                <p class="text-[12.5px] text-ink-2 tabular-nums mt-0.5">Today {{ formatCurrency(s.todayWage) }}</p>
              </div>
              <span class="text-[13px] font-semibold text-success-700 tabular-nums">{{ s.attended }}/{{ s.scheduled }}</span>
            </div>
            <div class="h-1.5 w-full rounded-full bg-recessed overflow-hidden">
              <div
                class="h-full bg-brand-500 dark:bg-accent-yellow rounded-full transition-[width] duration-500"
                :style="{ width: `${s.scheduled ? Math.min(100, (s.attended / s.scheduled) * 100) : 0}%` }"
              />
            </div>
            <div v-if="s.todayOvertimeMinutes > 0" class="text-[12px] text-brand-500 dark:text-accent-yellow font-medium tabular-nums">
              OT {{ formatDuration(s.todayOvertimeMinutes) }}
            </div>
          </button>
        </section>
      </div>

      <div class="lg:col-span-5 space-y-5">
        <div class="card-surface p-3 space-y-2.5">
          <SiteMap :key="`d_${validSelectedSiteId || 'all'}`" :sites="visibleSites" :pins="mapPins" height-class="h-[300px]" />
          <div class="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-[12px] text-ink-2">
            <span class="inline-flex items-center gap-1.5"><span class="h-2.5 w-2.5 rounded-sm bg-brand-500 dark:bg-accent-yellow" />Site</span>
            <span class="inline-flex items-center gap-1.5"><span class="h-2.5 w-2.5 rounded-full bg-success-500" />Checked in</span>
            <span class="inline-flex items-center gap-1.5"><span class="h-2.5 w-2.5 rounded-full bg-warn-500" />Flagged</span>
          </div>
        </div>
        <div class="card-surface p-5 space-y-3">
          <h3 class="text-[15px] font-medium text-ink">
            {{ selectedSite ? `${selectedSite.name} · 7 days` : 'Last 7 days' }}
          </h3>
          <WeekChart :rows="week" :from="weekStart" />
        </div>
      </div>
    </div>

    <AttendanceDetailModal v-if="detailRecord" :record="detailRecord" @close="onCloseDetail" />
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { Download, Flag, SlidersHorizontal, ChevronDown, ChevronRight } from 'lucide-vue-next';
import {
  buildRows,
  dateKey,
  dateOnly,
  formatCurrency,
  formatDuration,
  formatShortDate,
  formatTime,
  hasWageRates,
  parseDateKey,
  summarizeEmployees,
} from '@shared';
import {
  EmptyState,
  SegmentedControl,
  Skeleton,
  StatusBadge,
  useToast,
} from '@shared-ui';
import { useAdminStore } from '../stores/admin.js';
import { exportCsv, exportExcel, exportPdf, summaryHeader, summaryRow } from '../services/reportExporter.js';
import AttendanceDetailModal from '../components/AttendanceDetailModal.vue';

const admin = useAdminStore();
const toast = useToast();

const now = new Date();
const fromKey = ref(dateKey(new Date(now.getFullYear(), now.getMonth(), 1)));
const toKey = ref(dateKey(dateOnly(now)));
const employeeUid = ref('');
const siteId = ref('');
const filtersOpen = ref(false);
const viewMode = ref('summary'); // summary | daily
const viewTransition = ref('step-forward');
const expandedSummaryUid = ref(null);
const records = ref([]);
const loading = ref(false);
const error = ref('');
const exportOpen = ref(false);
const detailRecord = ref(null);

const staff = computed(() => admin.employees.filter((e) => e.role !== 'admin'));
const validSiteId = computed(() => (admin.sites.some((s) => s.id === siteId.value) ? siteId.value : ''));

const activeFilterCount = computed(() => (employeeUid.value ? 1 : 0) + (validSiteId.value ? 1 : 0));
const rangeLabel = computed(() => `${formatShortDate(fromKey.value)} – ${formatShortDate(toKey.value)}`);

function setViewMode(next) {
  if (next === viewMode.value) return;
  viewTransition.value = next === 'daily' ? 'step-forward' : 'step-back';
  viewMode.value = next;
}

async function load() {
  if (!fromKey.value || !toKey.value || fromKey.value > toKey.value) return;
  loading.value = true;
  error.value = '';
  try {
    records.value = await admin.fetchAttendanceRange(fromKey.value, toKey.value);
  } catch (e) {
    error.value = e.message || 'Could not load report.';
  } finally {
    loading.value = false;
  }
}

watch([fromKey, toKey], load, { immediate: true });

function setPreset(kind) {
  const n = new Date();
  if (kind === 'month') {
    fromKey.value = dateKey(new Date(n.getFullYear(), n.getMonth(), 1));
    toKey.value = dateKey(dateOnly(n));
  } else if (kind === 'lastMonth') {
    fromKey.value = dateKey(new Date(n.getFullYear(), n.getMonth() - 1, 1));
    toKey.value = dateKey(new Date(n.getFullYear(), n.getMonth(), 0));
  } else if (kind === '7d') {
    const start = dateOnly(n);
    start.setDate(start.getDate() - 6);
    fromKey.value = dateKey(start);
    toKey.value = dateKey(dateOnly(n));
  }
}

const rows = computed(() =>
  buildRows({
    employees: admin.employees,
    records: records.value,
    shifts: admin.shifts,
    from: parseDateKey(fromKey.value),
    to: parseDateKey(toKey.value),
    now: new Date(),
    employeeUid: employeeUid.value || null,
    siteId: validSiteId.value || null,
  }),
);
const summary = computed(() => summarizeEmployees(rows.value));
const totalPayroll = computed(() => summary.value.reduce((s, item) => s + item.totalPay, 0));

function doExport(format) {
  exportOpen.value = false;
  const baseName = `attendance_${fromKey.value}_to_${toKey.value}`;
  const title = `Attendance report · ${formatShortDate(fromKey.value)} – ${formatShortDate(toKey.value)}`;
  try {
    if (format === 'excel') exportExcel(rows.value, summary.value, baseName);
    else if (format === 'csv') exportCsv(rows.value, baseName);
    else if (format === 'pdf') exportPdf(rows.value, summary.value, { baseName, title });
    toast.success(`Exported ${format.toUpperCase()} report.`);
  } catch (e) {
    toast.error(e.message || 'Export failed.');
  }
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex items-center justify-between gap-2">
      <button
        type="button"
        :aria-expanded="filtersOpen"
        aria-controls="reports-filters"
        @click="filtersOpen = !filtersOpen"
        class="min-w-0 inline-flex items-center gap-2 px-4 min-h-[44px] rounded-full bg-surface border border-line text-[13px] font-medium text-ink shadow-1 hover:bg-recessed active:scale-[0.985] transition"
      >
        <SlidersHorizontal class="w-4 h-4 text-brand-500 shrink-0" />
        <span class="truncate">{{ rangeLabel }}</span>
        <span
          v-if="activeFilterCount > 0"
          class="h-5 min-w-[20px] px-1.5 rounded-full bg-brand-500 dark:bg-accent-yellow text-white dark:text-[#090A0C] text-[11px] font-semibold flex items-center justify-center shrink-0 tabular-nums"
        >
          {{ activeFilterCount }}
        </span>
      </button>

      <div class="relative shrink-0">
        <button
          :disabled="!rows.length"
          @click="exportOpen = !exportOpen"
          class="btn-primary px-4 min-h-[44px] rounded-full text-[13px] disabled:opacity-40"
        >
          <Download class="w-4 h-4" /> Export
        </button>
        <div v-if="exportOpen" @click="exportOpen = false" class="fixed inset-0 z-20" />
        <Transition name="sheet">
          <div
            v-if="exportOpen"
            class="absolute right-0 mt-2 w-46 bg-surface rounded-2xl shadow-3 border border-line overflow-hidden z-30 p-1.5"
          >
            <button @click="doExport('excel')" class="w-full text-left px-3.5 py-2.5 min-h-[44px] rounded-xl text-[13.5px] font-medium text-ink hover:bg-recessed transition">
              Excel (.xlsx)
            </button>
            <button @click="doExport('csv')" class="w-full text-left px-3.5 py-2.5 min-h-[44px] rounded-xl text-[13.5px] font-medium text-ink hover:bg-recessed transition">
              CSV (.csv)
            </button>
            <button @click="doExport('pdf')" class="w-full text-left px-3.5 py-2.5 min-h-[44px] rounded-xl text-[13.5px] font-medium text-ink hover:bg-recessed transition">
              PDF (.pdf)
            </button>
          </div>
        </Transition>
      </div>
    </div>

    <div id="reports-filters" :class="['accordion', filtersOpen ? 'open' : '']">
      <div class="accordion-inner">
        <div class="card-surface p-4 sm:p-5 space-y-3.5 mb-1">
          <div class="flex overflow-x-auto no-scrollbar gap-2">
            <button
              @click="setPreset('month')"
              class="shrink-0 px-4 min-h-[40px] rounded-full text-[12.5px] font-medium bg-recessed text-ink hover:brightness-95 active:scale-95 transition"
            >
              This month
            </button>
            <button
              @click="setPreset('lastMonth')"
              class="shrink-0 px-4 min-h-[40px] rounded-full text-[12.5px] font-medium bg-recessed text-ink hover:brightness-95 active:scale-95 transition"
            >
              Last month
            </button>
            <button
              @click="setPreset('7d')"
              class="shrink-0 px-4 min-h-[40px] rounded-full text-[12.5px] font-medium bg-recessed text-ink hover:brightness-95 active:scale-95 transition"
            >
              Last 7 days
            </button>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div class="space-y-1">
              <label class="block text-[12px] font-medium text-ink-2">From</label>
              <input v-model="fromKey" type="date" :max="toKey" class="input-lux py-2" />
            </div>
            <div class="space-y-1">
              <label class="block text-[12px] font-medium text-ink-2">To</label>
              <input v-model="toKey" type="date" :min="fromKey" class="input-lux py-2" />
            </div>
            <div class="space-y-1">
              <label class="block text-[12px] font-medium text-ink-2">Employee</label>
              <select v-model="employeeUid" class="input-lux py-2 truncate">
                <option value="">All staff</option>
                <option v-for="e in staff" :key="e.uid" :value="e.uid">{{ e.name }}</option>
              </select>
            </div>
            <div class="space-y-1">
              <label class="block text-[12px] font-medium text-ink-2">Site</label>
              <select v-model="siteId" class="input-lux py-2 truncate">
                <option value="">All sites</option>
                <option v-for="s in admin.sites" :key="s.id" :value="s.id">{{ s.name }}</option>
              </select>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div v-if="summary.length && !loading" class="card-surface px-5 py-4 flex flex-wrap items-center justify-between gap-4">
      <div>
        <p class="text-[12.5px] text-ink-2">Total payroll · {{ summary.length }} {{ summary.length === 1 ? 'person' : 'people' }}</p>
        <p class="text-[28px] font-light tracking-[-0.04em] text-ink dark:text-accent-yellow tabular-nums leading-tight mt-0.5">
          {{ formatCurrency(totalPayroll) }}
        </p>
      </div>
      <SegmentedControl
        :model-value="viewMode"
        :full-width="false"
        :compact="true"
        aria-label="Report view"
        :options="[
          { value: 'summary', label: 'Summary' },
          { value: 'daily', label: 'Daily' },
        ]"
        @update:model-value="setViewMode"
      />
    </div>

    <div v-if="error" role="alert" class="p-3.5 rounded-2xl bg-danger-50 text-danger-700 text-[13.5px] font-medium">
      {{ error }}
    </div>

    <div v-if="loading" class="card-surface p-5 space-y-3">
      <Skeleton v-for="n in 5" :key="n" class-name="h-10 w-full rounded-lg" />
    </div>

    <EmptyState
      v-else-if="!rows.length"
      kind="history"
      title="No entries for this range."
      message="Try expanding your dates or clearing the filters."
    />

    <Transition v-else :name="viewTransition" mode="out-in">
      <div v-if="viewMode === 'summary'" key="summary">
        <div class="card-surface overflow-hidden divide-y divide-line md:hidden">
          <div v-for="s in summary" :key="`ms_${s.employee.uid}`">
            <button
              type="button"
              :aria-expanded="expandedSummaryUid === s.employee.uid"
              @click="expandedSummaryUid = expandedSummaryUid === s.employee.uid ? null : s.employee.uid"
              class="w-full min-h-[64px] px-4 py-3 flex items-center gap-3 text-left hover:bg-recessed/40 active:bg-recessed transition"
            >
              <div class="min-w-0 flex-1">
                <p class="text-[14.5px] font-medium text-ink truncate">{{ s.employee.name }}</p>
                <p class="text-[12.5px] text-ink-2 tabular-nums mt-0.5">
                  <span class="text-success-700">{{ s.present }}P</span>
                  · <span class="text-warn-700">{{ s.late }}L</span>
                  · <span class="text-warn-700">{{ s.halfDay }}H</span>
                  · <span class="text-danger-700">{{ s.absent }}A</span>
                </p>
              </div>
              <p class="text-[15px] font-semibold text-brand-500 dark:text-accent-yellow tabular-nums shrink-0">{{ formatCurrency(s.totalPay) }}</p>
              <ChevronDown
                :class="[
                  'w-4 h-4 text-ink-3 shrink-0 transition-transform duration-250',
                  expandedSummaryUid === s.employee.uid ? 'rotate-180 text-ink' : '',
                ]"
              />
            </button>

            <div :class="['accordion', expandedSummaryUid === s.employee.uid ? 'open' : '']">
              <div class="accordion-inner">
                <div class="px-4 pb-3.5 pt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-ink-2 tabular-nums bg-recessed/45 border-t border-line">
                  <span>Worked <span class="text-ink font-medium">{{ formatDuration(s.workedMinutes) }}</span></span>
                  <span v-if="s.overtimeMinutes > 0">OT <span class="text-brand-500 dark:text-accent-yellow font-medium">{{ formatDuration(s.overtimeMinutes) }}</span></span>
                  <span v-if="s.basePay > 0">Base {{ formatCurrency(s.basePay) }}</span>
                  <span v-if="s.overtimePay > 0">OT pay {{ formatCurrency(s.overtimePay) }}</span>
                  <span v-if="s.flagged > 0" class="text-warn-700 font-medium">Flagged {{ s.flagged }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="hidden md:block card-surface overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-[13.5px] text-left">
              <thead class="text-[12px] font-medium text-ink-3 border-b border-line sticky top-0 bg-surface">
                <tr>
                  <th v-for="h in summaryHeader" :key="h" :class="['px-4 py-3 whitespace-nowrap', h !== 'Employee' && h !== 'Code' ? 'text-right' : '']">
                    {{ h }}
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-line">
                <tr v-for="s in summary" :key="s.employee.uid" class="hover:bg-recessed/45 transition">
                  <td
                    v-for="(val, idx) in summaryRow(s)"
                    :key="idx"
                    :class="['px-4 py-3 whitespace-nowrap tabular-nums', idx > 1 ? 'text-right text-ink-2' : 'text-ink font-medium']"
                  >
                    {{ val }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div v-else key="daily">
        <div class="card-surface divide-y divide-line md:hidden overflow-hidden">
          <button
            v-for="r in rows"
            :key="`md_${r.employee.uid}_${r.dateKey}`"
            type="button"
            @click="r.record && (detailRecord = r.record)"
            :class="['w-full min-h-[60px] px-4 py-3 flex items-center gap-3 text-left transition', r.record ? 'hover:bg-recessed/40 active:bg-recessed cursor-pointer' : 'cursor-default']"
          >
            <div class="min-w-0 flex-1 space-y-0.5">
              <div class="flex items-center gap-2">
                <p class="text-[14px] font-medium text-ink truncate flex-1">{{ r.employee.name }}</p>
                <Flag v-if="r.record?.flagged" :class="['w-3.5 h-3.5 shrink-0', r.record.reviewed ? 'text-ink-3/50' : 'text-warn-500']" />
                <StatusBadge :status="r.eval.status" />
              </div>
              <p class="text-[12.5px] text-ink-2 tabular-nums truncate">
                {{ formatShortDate(r.day) }}
                <template v-if="r.record">
                  · {{ formatTime(r.record.checkIn.time) }} → {{ r.record.checkOut ? formatTime(r.record.checkOut.time) : 'Active' }}
                </template>
                <template v-if="hasWageRates(r.employee) && r.wage.totalPay > 0">
                  · <span class="text-brand-500 dark:text-accent-yellow font-medium">{{ formatCurrency(r.wage.totalPay) }}</span>
                </template>
              </p>
            </div>
            <ChevronRight v-if="r.record" class="w-4 h-4 text-ink-3 shrink-0" />
          </button>
        </div>

        <div class="hidden md:block card-surface overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-[13.5px] text-left">
              <thead class="text-[12px] font-medium text-ink-3 border-b border-line sticky top-0 bg-surface">
                <tr>
                  <th class="px-4 py-3">Date</th>
                  <th class="px-4 py-3">Employee</th>
                  <th class="px-4 py-3">Status</th>
                  <th class="px-4 py-3">In</th>
                  <th class="px-4 py-3">Out</th>
                  <th class="px-4 py-3">Worked</th>
                  <th class="px-4 py-3 text-right">Wage</th>
                  <th class="px-4 py-3">Site</th>
                  <th class="px-3 py-3"><span class="sr-only">Flag</span></th>
                </tr>
              </thead>
              <tbody class="divide-y divide-line">
                <tr
                  v-for="r in rows"
                  :key="`${r.employee.uid}_${r.dateKey}`"
                  @click="r.record && (detailRecord = r.record)"
                  :class="['transition', r.record ? 'hover:bg-recessed/45 cursor-pointer' : '']"
                >
                  <td class="px-4 py-3 text-ink-2 tabular-nums whitespace-nowrap">{{ formatShortDate(r.day) }}</td>
                  <td class="px-4 py-3 text-ink font-medium whitespace-nowrap">{{ r.employee.name }}</td>
                  <td class="px-4 py-3"><StatusBadge :status="r.eval.status" /></td>
                  <td class="px-4 py-3 text-ink-2 tabular-nums whitespace-nowrap">{{ r.record ? formatTime(r.record.checkIn.time) : '–' }}</td>
                  <td class="px-4 py-3 text-ink-2 tabular-nums whitespace-nowrap">{{ r.record?.checkOut ? formatTime(r.record.checkOut.time) : '–' }}</td>
                  <td class="px-4 py-3 text-ink-2 tabular-nums whitespace-nowrap">{{ r.eval.workedMinutes ? formatDuration(r.eval.workedMinutes) : '–' }}</td>
                  <td class="px-4 py-3 text-right font-medium text-ink tabular-nums whitespace-nowrap">{{ hasWageRates(r.employee) ? formatCurrency(r.wage.totalPay) : '–' }}</td>
                  <td class="px-4 py-3 text-ink-2 whitespace-nowrap">{{ r.record?.checkIn.siteName || '–' }}</td>
                  <td class="px-3 py-3">
                    <Flag v-if="r.record?.flagged" :class="['w-4 h-4', r.record.reviewed ? 'text-ink-3/50' : 'text-warn-500']" />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </Transition>

    <AttendanceDetailModal v-if="detailRecord" :record="detailRecord" @close="detailRecord = null" />
  </div>
</template>

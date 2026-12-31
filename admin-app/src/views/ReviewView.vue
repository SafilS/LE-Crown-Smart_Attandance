<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { Check, Ban, ChevronRight } from 'lucide-vue-next';
import { flagReasonLabel, formatDay, formatTime } from '@shared';
import { EmptyState, useToast } from '@shared-ui';
import { useAdminStore } from '../stores/admin.js';
import SelfieThumb from '../components/SelfieThumb.vue';
import AttendanceDetailModal from '../components/AttendanceDetailModal.vue';

const admin = useAdminStore();
const toast = useToast();

const selected = ref(null);
const activeReason = ref('all');
const checkedIds = ref(new Set());
const busyId = ref(null);
const bulkBusy = ref(false);
const focusIndex = ref(-1);

function reasonsFor(record) {
  return [...new Set([...(record.checkIn.flagReasons || []), ...(record.checkOut?.flagReasons || [])])];
}

const availableReasons = computed(() => {
  const set = new Set();
  for (const r of admin.pendingReviews) {
    for (const reason of reasonsFor(r)) set.add(reason);
  }
  return Array.from(set);
});

const sorted = computed(() =>
  [...admin.pendingReviews]
    .sort((a, b) => b.date.localeCompare(a.date))
    .filter((r) => activeReason.value === 'all' || reasonsFor(r).includes(activeReason.value)),
);

const allChecked = computed(
  () => sorted.value.length > 0 && sorted.value.every((r) => checkedIds.value.has(r.id)),
);

function toggleCheck(id) {
  const next = new Set(checkedIds.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  checkedIds.value = next;
}

function toggleAll() {
  if (allChecked.value) checkedIds.value = new Set();
  else checkedIds.value = new Set(sorted.value.map((r) => r.id));
}

async function quickReview(record, decision) {
  busyId.value = record.id;
  try {
    await admin.reviewAttendance(record.id, { decision, note: '' });
    const next = new Set(checkedIds.value);
    next.delete(record.id);
    checkedIds.value = next;
    toast.success(`${record.employeeName} ${decision}.`);
  } catch (e) {
    toast.error(e.message || 'Could not save review.');
  } finally {
    busyId.value = null;
  }
}

async function bulkApprove() {
  const ids = Array.from(checkedIds.value).filter((id) => sorted.value.some((r) => r.id === id));
  if (!ids.length) return;
  bulkBusy.value = true;
  try {
    await Promise.all(ids.map((id) => admin.reviewAttendance(id, { decision: 'approved', note: 'Bulk approved' })));
    checkedIds.value = new Set();
    toast.success(`Approved ${ids.length} ${ids.length === 1 ? 'record' : 'records'}.`);
  } catch (e) {
    toast.error(e.message || 'Some reviews could not be saved.');
  } finally {
    bulkBusy.value = false;
  }
}

// Desktop keyboard shortcuts: J/K move, A approve, Enter open
function onKeydown(e) {
  if (selected.value) return;
  const tag = e.target?.tagName?.toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
  if (!sorted.value.length) return;

  if (e.key.toLowerCase() === 'j') {
    focusIndex.value = Math.min(sorted.value.length - 1, focusIndex.value + 1);
  } else if (e.key.toLowerCase() === 'k') {
    focusIndex.value = Math.max(0, focusIndex.value - 1);
  } else if (e.key.toLowerCase() === 'a' && focusIndex.value >= 0 && sorted.value[focusIndex.value]) {
    quickReview(sorted.value[focusIndex.value], 'approved');
  } else if (e.key === 'Enter' && focusIndex.value >= 0 && sorted.value[focusIndex.value]) {
    selected.value = sorted.value[focusIndex.value];
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));
</script>

<template>
  <div class="space-y-4">
    <!-- Filter Chips by Flag Reason -->
    <div
      v-if="availableReasons.length"
      class="flex overflow-x-auto no-scrollbar gap-2 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap"
    >
      <button
        type="button"
        @click="activeReason = 'all'"
        :class="[
          'shrink-0 px-4 min-h-[40px] rounded-full text-[12.5px] font-medium transition active:scale-95',
          activeReason === 'all'
            ? 'bg-hero text-accent-yellow border border-accent-yellow/25'
            : 'bg-surface border border-line text-ink-2 hover:text-ink',
        ]"
      >
        All ({{ admin.pendingReviews.length }})
      </button>
      <button
        v-for="reason in availableReasons"
        :key="reason"
        type="button"
        @click="activeReason = reason"
        :class="[
          'shrink-0 px-4 min-h-[40px] rounded-full text-[12.5px] font-medium transition active:scale-95',
          activeReason === reason
            ? 'bg-hero text-accent-yellow border border-accent-yellow/25'
            : 'bg-surface border border-line text-ink-2 hover:text-ink',
        ]"
      >
        {{ flagReasonLabel(reason) }}
      </button>
    </div>

    <EmptyState
      v-if="!sorted.length"
      kind="review"
      title="Nothing needs your attention."
      message="Everything looks good today. Flagged check-ins will show up here."
    />

    <template v-else>
      <!-- Select All / Bulk Action Bar -->
      <div class="flex flex-wrap items-center justify-between gap-2 px-1">
        <label class="inline-flex items-center gap-2.5 min-h-[40px] text-[13px] font-medium text-ink-2 cursor-pointer">
          <input
            type="checkbox"
            :checked="allChecked"
            @change="toggleAll"
            class="h-4.5 w-4.5 rounded accent-brand-500"
          />
          <span>Select all ({{ sorted.length }})</span>
        </label>

        <button
          v-if="checkedIds.size > 0"
          type="button"
          :disabled="bulkBusy"
          @click="bulkApprove"
          class="btn-primary px-4 min-h-[40px] text-[13px] rounded-full disabled:opacity-50"
        >
          <Check class="w-4 h-4" />
          {{ bulkBusy ? 'Approving…' : `Approve selected (${checkedIds.size})` }}
        </button>
      </div>

      <div class="card-surface overflow-hidden divide-y divide-line">
        <div
          v-for="(record, idx) in sorted"
          :key="record.id"
          :class="[
            'p-4 flex flex-col sm:flex-row sm:items-center gap-3.5 transition',
            focusIndex === idx ? 'bg-brand-50/60' : '',
          ]"
        >
          <div class="flex items-start gap-3 flex-1 min-w-0">
            <input
              type="checkbox"
              :checked="checkedIds.has(record.id)"
              @change="toggleCheck(record.id)"
              :aria-label="`Select ${record.employeeName}`"
              class="mt-4 h-4.5 w-4.5 rounded accent-brand-500 shrink-0"
            />
            <SelfieThumb :src="record.checkIn.photoUrl" :alt="record.employeeName" size-class="w-13 h-13" />
            <button
              type="button"
              @click="selected = record"
              class="min-w-0 flex-1 space-y-1 text-left"
            >
              <p class="text-[15px] font-medium text-ink truncate">{{ record.employeeName }}</p>
              <p class="text-[12.5px] text-ink-2 tabular-nums">
                {{ formatDay(record.date) }} · {{ formatTime(record.checkIn.time) }}
                <template v-if="record.checkOut"> → {{ formatTime(record.checkOut.time) }}</template>
              </p>
              <div class="flex flex-wrap gap-1.5 pt-0.5">
                <span
                  v-for="r in reasonsFor(record)"
                  :key="r"
                  class="px-2.5 py-0.5 rounded-full text-[11.5px] font-medium bg-warn-50 text-warn-700"
                >
                  {{ flagReasonLabel(r) }}
                </span>
              </div>
            </button>
          </div>

          <!-- Inline Approve / Reject / Inspect -->
          <div class="flex items-center gap-2 sm:shrink-0 pl-8 sm:pl-0">
            <button
              type="button"
              :disabled="busyId === record.id"
              @click="quickReview(record, 'rejected')"
              class="flex-1 sm:flex-none min-h-[40px] px-3.5 rounded-xl bg-danger-50 text-danger-700 text-[13px] font-medium inline-flex items-center justify-center gap-1.5 hover:brightness-95 active:scale-95 disabled:opacity-50 transition"
            >
              <Ban class="w-3.5 h-3.5" /> Reject
            </button>
            <button
              type="button"
              :disabled="busyId === record.id"
              @click="quickReview(record, 'approved')"
              class="flex-1 sm:flex-none min-h-[40px] px-3.5 rounded-xl bg-brand-500 text-white text-[13px] font-medium inline-flex items-center justify-center gap-1.5 hover:bg-brand-600 active:scale-95 disabled:opacity-50 transition"
            >
              <Check class="w-3.5 h-3.5" /> Approve
            </button>
            <button
              type="button"
              @click="selected = record"
              aria-label="Inspect details"
              class="h-10 w-10 rounded-xl bg-recessed text-ink-2 hover:text-ink flex items-center justify-center shrink-0 transition"
            >
              <ChevronRight class="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <p class="hidden md:block text-[12px] text-ink-3 px-1">
        Tip: Use <kbd class="px-1.5 py-0.5 rounded bg-recessed text-ink-2">J</kbd> / <kbd class="px-1.5 py-0.5 rounded bg-recessed text-ink-2">K</kbd> to navigate, <kbd class="px-1.5 py-0.5 rounded bg-recessed text-ink-2">A</kbd> to approve, <kbd class="px-1.5 py-0.5 rounded bg-recessed text-ink-2">Enter</kbd> to inspect.
      </p>
    </template>

    <AttendanceDetailModal v-if="selected" :record="selected" @close="selected = null" />
  </div>
</template>

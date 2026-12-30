<script setup>
import { ref } from 'vue';
import { Plus, ChevronDown } from 'lucide-vue-next';
import { formatDuration } from '@shared';
import { EmptyState, useConfirm, useToast } from '@shared-ui';
import { useAdminStore } from '../stores/admin.js';
import ShiftFormModal from '../components/ShiftFormModal.vue';

const admin = useAdminStore();
const { confirmAction } = useConfirm();
const toast = useToast();

const weekdays = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const showForm = ref(false);
const editing = ref(null);
const expandedId = ref(null);

function openAdd() {
  editing.value = null;
  showForm.value = true;
}
function openEdit(s) {
  editing.value = s;
  showForm.value = true;
}
function toggleExpand(id) {
  expandedId.value = expandedId.value === id ? null : id;
}
async function onDelete(s) {
  const ok = await confirmAction({
    title: `Delete ${s.name}?`,
    message: 'Employees on this shift won’t have late or half-day rules until reassigned.',
    confirmLabel: 'Delete shift',
    destructive: true,
  });
  if (!ok) return;
  try {
    await admin.deleteShift(s.id);
    toast.success(`${s.name} deleted.`);
  } catch (e) {
    toast.error(e.message || 'Could not delete shift.');
  }
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex items-center justify-between px-0.5">
      <p class="text-[13px] text-ink-2 tabular-nums">
        {{ admin.shifts.length }} {{ admin.shifts.length === 1 ? 'shift' : 'shifts' }}
      </p>
      <button @click="openAdd" class="btn-obsidian px-4 min-h-[44px] text-[13.5px]">
        <Plus class="w-4 h-4" /> Add shift
      </button>
    </div>

    <EmptyState
      v-if="!admin.shifts.length"
      kind="shifts"
      title="No shifts yet."
      message="Add a schedule to track on-time, late, and overtime hours."
    />

    <div v-else class="card-surface overflow-hidden divide-y divide-line">
      <div v-for="s in admin.shifts" :key="s.id">
        <button
          type="button"
          :aria-expanded="expandedId === s.id"
          @click="toggleExpand(s.id)"
          class="w-full min-h-[72px] p-4 sm:p-5 flex items-center gap-3 text-left hover:bg-recessed/40 active:bg-recessed transition"
        >
          <div class="min-w-0 flex-1 space-y-2.5">
            <div class="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <p class="text-[15px] font-medium text-ink">{{ s.name }}</p>
              <p class="text-[13px] text-ink-2 tabular-nums">{{ s.start }} – {{ s.end }}</p>
            </div>

            <div class="flex items-center gap-1.5" aria-label="Work days">
              <span
                v-for="(label, idx) in weekdays"
                :key="idx"
                :class="[
                  'h-6 w-6 rounded-full text-[11px] font-medium flex items-center justify-center',
                  s.workDays.includes(idx + 1)
                    ? 'bg-ink text-canvas'
                    : 'bg-recessed text-ink-3',
                ]"
              >
                {{ label }}
              </span>
            </div>
          </div>

          <ChevronDown
            :class="[
              'w-4 h-4 text-ink-3 shrink-0 transition-transform duration-250',
              expandedId === s.id ? 'rotate-180 text-ink' : '',
            ]"
          />
        </button>

        <div :class="['accordion', expandedId === s.id ? 'open' : '']">
          <div class="accordion-inner">
            <div class="px-4 sm:px-5 pb-4 pt-2.5 flex flex-wrap items-center justify-between gap-3 bg-recessed/45 border-t border-line">
              <p class="text-[12.5px] text-ink-2 tabular-nums">
                {{ s.graceMinutes }}m grace · half-day if late &gt; {{ s.halfDayAfterMinutes }}m or under {{ formatDuration(s.minFullDayMinutes) }}
              </p>
              <div class="flex items-center gap-2">
                <button
                  @click.stop="openEdit(s)"
                  class="min-h-[40px] px-4 rounded-xl bg-surface text-[13px] font-medium text-ink shadow-1 active:scale-95 transition"
                >
                  Edit
                </button>
                <button
                  @click.stop="onDelete(s)"
                  class="min-h-[40px] px-4 rounded-xl bg-surface text-[13px] font-medium text-danger-700 shadow-1 active:scale-95 transition"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <ShiftFormModal v-if="showForm" :shift="editing" @close="showForm = false" />
  </div>
</template>

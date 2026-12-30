<script setup>
import { ref, computed } from 'vue';
import {
  Search,
  Plus,
  Pencil,
  Smartphone,
  ScanFace,
  KeyRound,
  ChevronDown,
  ArrowUpDown,
} from 'lucide-vue-next';
import { formatCurrency, hasWageRates } from '@shared';
import {
  EmptyState,
  SegmentedControl,
  Skeleton,
  useConfirm,
  useToast,
} from '@shared-ui';
import { useAdminStore } from '../stores/admin.js';
import SelfieThumb from '../components/SelfieThumb.vue';
import EmployeeFormModal from '../components/EmployeeFormModal.vue';
import PasswordModal from '../components/PasswordModal.vue';

const admin = useAdminStore();
const { confirmAction } = useConfirm();
const toast = useToast();

const query = ref('');
const statusFilter = ref('active'); // active | all
const sortKey = ref('name'); // name | role | wage | status
const sortDir = ref('asc'); // asc | desc
const expandedUid = ref(null);
const editingEmployee = ref(null);
const showForm = ref(false);
const passwordTarget = ref(null);

function setSort(key) {
  if (sortKey.value === key) sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc';
  else {
    sortKey.value = key;
    sortDir.value = 'asc';
  }
}

function ariaSortFor(key) {
  if (sortKey.value !== key) return 'none';
  return sortDir.value === 'asc' ? 'ascending' : 'descending';
}

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase();
  const list = admin.employees
    .filter((e) => statusFilter.value === 'all' || e.active)
    .filter(
      (e) =>
        !q ||
        e.name.toLowerCase().includes(q) ||
        e.email.toLowerCase().includes(q) ||
        (e.employeeCode || '').toLowerCase().includes(q),
    );

  const dir = sortDir.value === 'asc' ? 1 : -1;
  return [...list].sort((a, b) => {
    if (sortKey.value === 'wage') return ((a.dailyWage || 0) - (b.dailyWage || 0)) * dir;
    if (sortKey.value === 'status') return (Number(a.active) - Number(b.active)) * dir;
    if (sortKey.value === 'role') return a.role.localeCompare(b.role) * dir;
    return a.name.localeCompare(b.name) * dir;
  });
});

function toggleExpand(uid) {
  expandedUid.value = expandedUid.value === uid ? null : uid;
}

function shiftName(id) {
  return admin.shifts.find((s) => s.id === id)?.name || 'No shift';
}

function siteNames(ids) {
  if (!ids?.length) return 'Any site';
  return admin.sites
    .filter((s) => ids.includes(s.id))
    .map((s) => s.name)
    .join(', ') || 'Any site';
}

function initials(name) {
  return String(name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');
}

function openAdd() {
  editingEmployee.value = null;
  showForm.value = true;
}

function openEdit(emp) {
  editingEmployee.value = emp;
  showForm.value = true;
}

async function onResetDevice(emp) {
  const ok = await confirmAction({
    title: 'Reset linked phone?',
    message: `${emp.name} will be able to sign in and link a new phone on next login.`,
    confirmLabel: 'Reset phone',
    destructive: true,
  });
  if (!ok) return;
  try {
    await admin.resetDevice(emp.uid);
    toast.success(`Phone reset for ${emp.name}.`);
  } catch (e) {
    toast.error(`Failed: ${e.message}`);
  }
}

async function onResetFace(emp) {
  const ok = await confirmAction({
    title: 'Reset enrolled face?',
    message: `${emp.name} will need to take a new reference selfie before checking in.`,
    confirmLabel: 'Reset face',
    destructive: true,
  });
  if (!ok) return;
  try {
    await admin.resetFace(emp.uid);
    toast.success(`Face reset for ${emp.name}.`);
  } catch (e) {
    toast.error(`Failed: ${e.message}`);
  }
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex items-center gap-2.5">
      <div class="relative flex-1">
        <Search class="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          v-model="query"
          type="text"
          placeholder="Search people…"
          aria-label="Search employees"
          class="input-lux pl-10 bg-surface border-line shadow-1"
        />
      </div>
      <button @click="openAdd" class="btn-obsidian px-4 min-h-[44px] text-[13.5px] shrink-0">
        <Plus class="w-4 h-4" />
        <span>Add</span>
      </button>
    </div>

    <div class="flex items-center justify-between px-1">
      <p class="text-[13px] text-ink-2 tabular-nums">
        {{ filtered.length }} {{ filtered.length === 1 ? 'person' : 'people' }}
      </p>
      <SegmentedControl
        v-model="statusFilter"
        :full-width="false"
        :compact="true"
        aria-label="Filter employees by status"
        :options="[
          { value: 'active', label: 'Active' },
          { value: 'all', label: 'All' },
        ]"
      />
    </div>

    <!-- Skeleton Loading -->
    <div v-if="admin.loadingCore" class="card-surface p-4 space-y-3">
      <div v-for="n in 5" :key="n" class="flex items-center gap-3">
        <Skeleton class-name="w-11 h-11 rounded-xl shrink-0" />
        <div class="flex-1 space-y-2">
          <Skeleton class-name="h-4 w-36 rounded-md" />
          <Skeleton class-name="h-3 w-48 rounded-md" />
        </div>
      </div>
    </div>

    <EmptyState
      v-else-if="!filtered.length"
      kind="team"
      title="No one matched."
      message="Try another name, or switch the filter to All."
    />

    <template v-else>
      <!-- Expandable Mobile Staff Rows -->
      <div class="card-surface overflow-hidden divide-y divide-line lg:hidden">
        <div v-for="e in filtered" :key="`m_${e.uid}`">
          <button
            type="button"
            :aria-expanded="expandedUid === e.uid"
            @click="toggleExpand(e.uid)"
            class="w-full min-h-[64px] px-4 py-3 flex items-center gap-3 text-left hover:bg-recessed/40 active:bg-recessed transition"
          >
            <SelfieThumb v-if="e.faceEnrolled" :src="e.faceUrl" :alt="e.name" size-class="w-11 h-11" />
            <div
              v-else
              class="w-11 h-11 rounded-xl bg-recessed text-ink flex items-center justify-center text-[13px] font-semibold shrink-0"
            >
              {{ initials(e.name) }}
            </div>

            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2">
                <p class="text-[14.5px] font-medium text-ink truncate">{{ e.name }}</p>
                <span
                  :class="[
                    'h-2 w-2 rounded-full shrink-0',
                    e.active ? 'bg-success-500' : 'bg-ink-3/40',
                  ]"
                  :aria-label="e.active ? 'Active' : 'Inactive'"
                />
              </div>
              <p class="text-[12.5px] text-ink-2 truncate tabular-nums mt-0.5 capitalize">
                {{ e.role }}<template v-if="hasWageRates(e)"> · {{ formatCurrency(e.dailyWage) }}/day</template>
              </p>
            </div>

            <ChevronDown
              :class="[
                'w-4 h-4 text-ink-3 shrink-0 transition-transform duration-250',
                expandedUid === e.uid ? 'rotate-180 text-ink' : '',
              ]"
            />
          </button>

          <div :class="['accordion', expandedUid === e.uid ? 'open' : '']">
            <div class="accordion-inner">
              <div class="px-4 pb-4 pt-2 space-y-3.5 bg-recessed/45 border-t border-line">
                <div class="grid grid-cols-2 gap-x-4 gap-y-2.5 pt-1 text-[12.5px]">
                  <div class="col-span-2">
                    <span class="text-ink-3">Email</span>
                    <p class="text-ink font-medium truncate">{{ e.email }}</p>
                  </div>
                  <div>
                    <span class="text-ink-3">Shift</span>
                    <p class="text-ink font-medium truncate">{{ shiftName(e.shiftId) }}</p>
                  </div>
                  <div>
                    <span class="text-ink-3">Sites</span>
                    <p class="text-ink font-medium truncate">{{ siteNames(e.siteIds) }}</p>
                  </div>
                  <div>
                    <span class="text-ink-3">Phone</span>
                    <p class="text-ink font-medium truncate">{{ e.deviceModel || 'Not linked' }}</p>
                  </div>
                  <div v-if="hasWageRates(e)">
                    <span class="text-ink-3">Half · Hour</span>
                    <p class="text-brand-500 font-medium tabular-nums">
                      {{ formatCurrency(e.dailyWage / 2) }} · {{ formatCurrency(e.dailyWage / 8) }}
                    </p>
                  </div>
                </div>

                <div class="grid grid-cols-2 gap-2 pt-1">
                  <button
                    @click.stop="openEdit(e)"
                    class="min-h-[44px] px-3 rounded-xl bg-surface text-[13px] font-medium text-ink shadow-1 active:scale-[0.98] transition"
                  >
                    Edit details
                  </button>
                  <button
                    @click.stop="passwordTarget = e"
                    class="min-h-[44px] px-3 rounded-xl bg-surface text-[13px] font-medium text-brand-500 shadow-1 active:scale-[0.98] transition"
                  >
                    Reset password
                  </button>
                  <button
                    @click.stop="onResetDevice(e)"
                    :disabled="!e.deviceId"
                    class="min-h-[44px] px-3 rounded-xl bg-recessed text-[12.5px] font-medium text-ink-2 active:scale-[0.98] disabled:opacity-40 transition"
                  >
                    Reset phone
                  </button>
                  <button
                    @click.stop="onResetFace(e)"
                    :disabled="!e.faceEnrolled"
                    class="min-h-[44px] px-3 rounded-xl bg-recessed text-[12.5px] font-medium text-ink-2 active:scale-[0.98] disabled:opacity-40 transition"
                  >
                    Reset face
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Sortable Desktop Table (N8) -->
      <div class="hidden lg:block card-surface overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-[13.5px] text-left">
            <thead class="text-[12px] font-medium text-ink-3 border-b border-line sticky top-0 bg-surface">
              <tr>
                <th class="px-5 py-3" :aria-sort="ariaSortFor('name')">
                  <button type="button" @click="setSort('name')" class="inline-flex items-center gap-1 hover:text-ink transition">
                    Name <ArrowUpDown class="w-3 h-3" />
                  </button>
                </th>
                <th class="px-4 py-3">Email</th>
                <th class="px-4 py-3" :aria-sort="ariaSortFor('role')">
                  <button type="button" @click="setSort('role')" class="inline-flex items-center gap-1 hover:text-ink transition">
                    Role <ArrowUpDown class="w-3 h-3" />
                  </button>
                </th>
                <th class="px-4 py-3">Shift</th>
                <th class="px-4 py-3">Sites</th>
                <th class="px-4 py-3" :aria-sort="ariaSortFor('wage')">
                  <button type="button" @click="setSort('wage')" class="inline-flex items-center gap-1 hover:text-ink transition">
                    Wage <ArrowUpDown class="w-3 h-3" />
                  </button>
                </th>
                <th class="px-4 py-3">Face</th>
                <th class="px-4 py-3" :aria-sort="ariaSortFor('status')">
                  <button type="button" @click="setSort('status')" class="inline-flex items-center gap-1 hover:text-ink transition">
                    Status <ArrowUpDown class="w-3 h-3" />
                  </button>
                </th>
                <th class="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-line">
              <tr v-for="e in filtered" :key="e.uid" class="hover:bg-recessed/45 transition">
                <td class="px-5 py-3 font-medium text-ink whitespace-nowrap">{{ e.name }}</td>
                <td class="px-4 py-3 text-ink-2 whitespace-nowrap">{{ e.email }}</td>
                <td class="px-4 py-3 text-ink-2 capitalize whitespace-nowrap">{{ e.role }}</td>
                <td class="px-4 py-3 text-ink-2 whitespace-nowrap">{{ shiftName(e.shiftId) }}</td>
                <td class="px-4 py-3 text-ink-2 whitespace-nowrap">{{ siteNames(e.siteIds) }}</td>
                <td class="px-4 py-3 text-ink font-medium tabular-nums whitespace-nowrap">
                  <template v-if="hasWageRates(e)">
                    {{ formatCurrency(e.dailyWage) }}/d
                    <span class="text-[11.5px] font-normal text-ink-3">
                      (½ {{ formatCurrency(e.dailyWage / 2) }})
                    </span>
                  </template>
                  <template v-else>–</template>
                </td>
                <td class="px-4 py-3">
                  <SelfieThumb v-if="e.faceEnrolled" :src="e.faceUrl" :alt="e.name" size-class="w-8 h-8" />
                  <span v-else class="text-[12px] text-ink-3">–</span>
                </td>
                <td class="px-4 py-3 whitespace-nowrap">
                  <span :class="['text-[12px] font-medium', e.active ? 'text-success-700' : 'text-ink-3']">
                    {{ e.active ? 'Active' : 'Inactive' }}
                  </span>
                </td>
                <td class="px-4 py-3">
                  <div class="flex items-center justify-end gap-1">
                    <button @click="openEdit(e)" title="Edit" aria-label="Edit employee" class="h-9 w-9 rounded-lg flex items-center justify-center text-ink-2 hover:text-ink hover:bg-recessed">
                      <Pencil class="w-4 h-4" />
                    </button>
                    <button @click="onResetDevice(e)" :disabled="!e.deviceId" title="Reset phone" aria-label="Reset phone" class="h-9 w-9 rounded-lg flex items-center justify-center text-ink-2 hover:text-warn-700 hover:bg-warn-50 disabled:opacity-30">
                      <Smartphone class="w-4 h-4" />
                    </button>
                    <button @click="onResetFace(e)" :disabled="!e.faceEnrolled" title="Reset face" aria-label="Reset face" class="h-9 w-9 rounded-lg flex items-center justify-center text-ink-2 hover:text-warn-700 hover:bg-warn-50 disabled:opacity-30">
                      <ScanFace class="w-4 h-4" />
                    </button>
                    <button @click="passwordTarget = e" title="Reset password" aria-label="Reset password" class="h-9 w-9 rounded-lg flex items-center justify-center text-ink-2 hover:text-brand-500 hover:bg-brand-50">
                      <KeyRound class="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>

    <EmployeeFormModal v-if="showForm" :employee="editingEmployee" @close="showForm = false" @saved="(m) => toast.success(m)" />
    <PasswordModal v-if="passwordTarget" :employee="passwordTarget" @close="passwordTarget = null" @saved="(m) => toast.success(m)" />
  </div>
</template>

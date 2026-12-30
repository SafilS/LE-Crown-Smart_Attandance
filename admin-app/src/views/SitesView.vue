<script setup>
import { ref, nextTick } from 'vue';
import { Plus, Pencil, Trash2 } from 'lucide-vue-next';
import { EmptyState, SegmentedControl, useConfirm, useToast } from '@shared-ui';
import { useAdminStore } from '../stores/admin.js';
import SiteMap from '../components/SiteMap.vue';
import SiteFormModal from '../components/SiteFormModal.vue';

const admin = useAdminStore();
const { confirmAction } = useConfirm();
const toast = useToast();

const mobileView = ref('list');
const viewTransition = ref('step-forward');
const mobileMapRef = ref(null);
const showForm = ref(false);
const editing = ref(null);

function openAdd() {
  editing.value = null;
  showForm.value = true;
}

function openEdit(site) {
  editing.value = site;
  showForm.value = true;
}

async function switchView(next) {
  if (next === mobileView.value) return;
  viewTransition.value = next === 'map' ? 'step-forward' : 'step-back';
  mobileView.value = next;
  if (next === 'map') {
    await nextTick();
    setTimeout(() => mobileMapRef.value?.invalidate(), 290);
  }
}

async function onDelete(site) {
  const ok = await confirmAction({
    title: `Delete ${site.name}?`,
    message: 'Staff assigned only to this site won’t be able to check in until reassigned.',
    confirmLabel: 'Delete site',
    destructive: true,
  });
  if (!ok) return;
  try {
    await admin.deleteSite(site.id);
    toast.success(`${site.name} deleted.`);
  } catch (e) {
    toast.error(e.message || 'Could not delete site.');
  }
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex items-center justify-between gap-2.5">
      <div class="lg:hidden">
        <SegmentedControl
          :model-value="mobileView"
          :full-width="false"
          :compact="true"
          aria-label="Sites view"
          :options="[
            { value: 'list', label: 'List' },
            { value: 'map', label: 'Map' },
          ]"
          @update:model-value="switchView"
        />
      </div>

      <p class="hidden lg:block text-[13px] text-ink-2 tabular-nums">
        {{ admin.sites.length }} {{ admin.sites.length === 1 ? 'site' : 'sites' }}
      </p>

      <button @click="openAdd" class="btn-obsidian px-4 min-h-[44px] text-[13.5px]">
        <Plus class="w-4 h-4" /> Add site
      </button>
    </div>

    <div class="hidden lg:block card-surface p-3">
      <SiteMap :sites="admin.sites" height-class="h-76" />
    </div>

    <div class="lg:hidden">
      <Transition :name="viewTransition" mode="out-in">
        <div v-if="mobileView === 'map'" key="map" class="card-surface p-3">
          <SiteMap ref="mobileMapRef" :sites="admin.sites" height-class="h-88" />
        </div>

        <div v-else key="list">
          <EmptyState
            v-if="!admin.sites.length"
            kind="sites"
            title="No sites yet."
            message="Add your first workplace to start tracking check-ins."
          />
          <div v-else class="card-surface overflow-hidden divide-y divide-line">
            <div v-for="s in admin.sites" :key="`m_${s.id}`" class="p-4 flex items-center gap-3">
              <div class="min-w-0 flex-1">
                <p class="text-[15px] font-medium text-ink truncate">{{ s.name }}</p>
                <p class="text-[12.5px] text-ink-2 truncate mt-0.5 tabular-nums">
                  <template v-if="s.address">{{ s.address }} · </template>{{ Math.round(s.radiusMeters) }} m radius
                </p>
              </div>
              <div class="flex items-center gap-1 shrink-0">
                <button
                  @click="openEdit(s)"
                  title="Edit"
                  :aria-label="`Edit ${s.name}`"
                  class="h-11 w-11 rounded-full flex items-center justify-center text-ink-2 hover:text-ink hover:bg-recessed transition"
                >
                  <Pencil class="w-4 h-4" />
                </button>
                <button
                  @click="onDelete(s)"
                  title="Delete"
                  :aria-label="`Delete ${s.name}`"
                  class="h-11 w-11 rounded-full flex items-center justify-center text-ink-2 hover:text-danger-700 hover:bg-danger-50 transition"
                >
                  <Trash2 class="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </div>

    <EmptyState
      v-if="!admin.sites.length"
      class="hidden lg:block"
      kind="sites"
      title="No sites yet."
      message="Add your first workplace to start tracking check-ins."
    />
    <div v-else class="hidden lg:grid grid-cols-2 gap-3.5">
      <div v-for="s in admin.sites" :key="s.id" class="card-surface p-5 flex items-center gap-3.5 transition hover:-translate-y-0.5">
        <div class="min-w-0 flex-1">
          <p class="text-[15px] font-medium text-ink truncate">{{ s.name }}</p>
          <p class="text-[12.5px] text-ink-2 truncate mt-0.5 tabular-nums">
            <template v-if="s.address">{{ s.address }} · </template>{{ Math.round(s.radiusMeters) }} m radius
          </p>
        </div>
        <div class="flex items-center gap-1 shrink-0">
          <button @click="openEdit(s)" title="Edit" :aria-label="`Edit ${s.name}`" class="h-10 w-10 rounded-full flex items-center justify-center text-ink-2 hover:text-ink hover:bg-recessed transition">
            <Pencil class="w-4 h-4" />
          </button>
          <button @click="onDelete(s)" title="Delete" :aria-label="`Delete ${s.name}`" class="h-10 w-10 rounded-full flex items-center justify-center text-ink-2 hover:text-danger-700 hover:bg-danger-50 transition">
            <Trash2 class="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>

    <SiteFormModal v-if="showForm" :site="editing" @close="showForm = false" />
  </div>
</template>

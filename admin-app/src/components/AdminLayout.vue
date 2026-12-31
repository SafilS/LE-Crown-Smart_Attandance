<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  LayoutDashboard,
  Flag,
  Users,
  MapPin,
  Clock,
  FileSpreadsheet,
  LogOut,
  Menu,
  X,
  Download,
  RefreshCw,
  MoreHorizontal,
  Search,
  Sun,
  Moon,
} from 'lucide-vue-next';
import {
  BaseModal,
  BrandLogo,
  InstallBanner,
  canInstall,
  promptInstall,
  useConfirm,
  useTheme,
  useToast,
} from '@shared-ui';
import { useAuthStore } from '../stores/auth.js';
import { useAdminStore } from '../stores/admin.js';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const admin = useAdminStore();
const { confirmAction } = useConfirm();
const toast = useToast();
const { isDark, setTheme } = useTheme();

const drawerOpen = ref(false);
const paletteOpen = ref(false);
const paletteQuery = ref('');

const navItems = computed(() => [
  { name: 'dashboard', label: 'Dashboard', to: '/', icon: LayoutDashboard },
  { name: 'review', label: 'Review', to: '/review', icon: Flag, badge: admin.pendingReviews.length },
  { name: 'employees', label: 'Employees', to: '/employees', icon: Users },
  { name: 'sites', label: 'Sites', to: '/sites', icon: MapPin },
  { name: 'shifts', label: 'Shifts', to: '/shifts', icon: Clock },
  { name: 'reports', label: 'Reports', to: '/reports', icon: FileSpreadsheet },
]);

const bottomTabs = computed(() => [
  { name: 'dashboard', label: 'Home', to: '/', icon: LayoutDashboard },
  { name: 'review', label: 'Review', to: '/review', icon: Flag, badge: admin.pendingReviews.length },
  { name: 'employees', label: 'Staff', to: '/employees', icon: Users },
  { name: 'reports', label: 'Reports', to: '/reports', icon: FileSpreadsheet },
]);

const isMoreActive = computed(() => route.name === 'sites' || route.name === 'shifts');

// Command palette items (N7)
const paletteResults = computed(() => {
  const q = paletteQuery.value.trim().toLowerCase();
  const out = [];
  for (const n of navItems.value) {
    if (!q || n.label.toLowerCase().includes(q)) {
      out.push({ id: `p_${n.name}`, group: 'Pages', label: n.label, sub: n.to, to: n.to, icon: n.icon });
    }
  }
  for (const e of admin.employees) {
    if (!q || e.name.toLowerCase().includes(q) || e.email.toLowerCase().includes(q)) {
      out.push({ id: `e_${e.uid}`, group: 'Employees', label: e.name, sub: e.email, to: '/employees', icon: Users });
    }
  }
  for (const s of admin.sites) {
    if (!q || s.name.toLowerCase().includes(q)) {
      out.push({ id: `s_${s.id}`, group: 'Sites', label: s.name, sub: s.address || `${Math.round(s.radiusMeters)} m`, to: '/sites', icon: MapPin });
    }
  }
  for (const sh of admin.shifts) {
    if (!q || sh.name.toLowerCase().includes(q)) {
      out.push({ id: `sh_${sh.id}`, group: 'Shifts', label: sh.name, sub: `${sh.start} – ${sh.end}`, to: '/shifts', icon: Clock });
    }
  }
  return out.slice(0, 14);
});

function openPalette() {
  paletteQuery.value = '';
  paletteOpen.value = true;
}

function goPalette(item) {
  paletteOpen.value = false;
  router.push(item.to);
}

function onGlobalKeydown(e) {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (paletteOpen.value) paletteOpen.value = false;
    else openPalette();
  }
}

onMounted(() => window.addEventListener('keydown', onGlobalKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', onGlobalKeydown));

function toggleTheme() {
  setTheme(isDark.value ? 'light' : 'dark');
}

async function manualRefresh() {
  await admin.refreshCore();
  if (!admin.coreError) toast.success('Data updated.');
}

async function signOut() {
  const ok = await confirmAction({
    title: 'Sign out?',
    message: 'You will need your admin email and password to sign back in.',
    confirmLabel: 'Sign out',
    cancelLabel: 'Stay',
  });
  if (!ok) return;
  drawerOpen.value = false;
  auth.logout();
  admin.clear();
  toast.info('Signed out.');
  router.push('/login');
}
</script>

<template>
  <div class="min-h-screen flex bg-canvas text-ink">
    <Transition name="sheet">
      <div
        v-if="drawerOpen"
        class="fixed inset-0 z-40 bg-black/45 backdrop-blur-[2px] lg:hidden"
        @click="drawerOpen = false"
      />
    </Transition>

    <!-- Sidebar -->
    <aside
      :class="[
        'fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] bg-surface border-r border-line flex flex-col transition-transform duration-280 ease-out safe-top safe-bottom lg:w-64 lg:static lg:translate-x-0',
        drawerOpen ? 'translate-x-0 shadow-[12px_0_40px_-16px_rgba(0,0,0,0.22)]' : '-translate-x-full',
      ]"
    >
      <div class="h-16 px-5 flex items-center justify-between gap-2">
        <BrandLogo size="sm" :show-wordmark="true" subtitle="Admin" />
        <button
          class="lg:hidden h-10 w-10 -mr-2 rounded-full flex items-center justify-center text-ink-2 hover:bg-recessed"
          @click="drawerOpen = false"
          aria-label="Close menu"
        >
          <X class="w-4.5 h-4.5" />
        </button>
      </div>

      <nav class="flex-1 px-3 py-2 space-y-0.5 overflow-y-auto" aria-label="Sidebar">
        <router-link
          v-for="item in navItems"
          :key="item.name"
          :to="item.to"
          :aria-current="route.name === item.name ? 'page' : undefined"
          @click="drawerOpen = false"
          :class="[
            'flex items-center gap-3 px-3 min-h-[44px] rounded-xl text-[14px] border-l-2 transition-colors duration-150',
            route.name === item.name
              ? 'bg-recessed border-brand-500 dark:border-accent-yellow text-ink dark:text-accent-yellow font-semibold'
              : 'border-transparent text-ink-2 font-medium hover:bg-recessed/55 hover:text-ink',
          ]"
        >
          <component
            :is="item.icon"
            :class="[
              'w-[18px] h-[18px] shrink-0',
              route.name === item.name ? 'text-brand-500 dark:text-accent-yellow' : 'text-ink-3',
            ]"
            :stroke-width="route.name === item.name ? 2 : 1.75"
          />
          <span class="flex-1 truncate">{{ item.label }}</span>
          <span
            v-if="item.badge > 0"
            class="px-2 py-0.5 text-[11.5px] font-semibold rounded-full bg-warn-50 text-warn-700 tabular-nums"
          >
            {{ item.badge }}
          </span>
        </router-link>
      </nav>

      <div class="p-3 border-t border-line space-y-2">
        <button
          type="button"
          @click="toggleTheme"
          class="w-full min-h-[42px] px-3 rounded-xl flex items-center gap-3 text-[13px] font-medium text-ink-2 hover:bg-recessed hover:text-ink transition"
        >
          <Sun v-if="isDark" class="w-4 h-4 text-warn-500" />
          <Moon v-else class="w-4 h-4 text-ink-3" />
          <span>{{ isDark ? 'Light mode' : 'Dark mode' }}</span>
        </button>

        <button
          v-if="canInstall"
          type="button"
          @click="promptInstall"
          class="btn-primary w-full py-2.5 text-[13px]"
        >
          <Download class="w-4 h-4" />
          Add to home screen
        </button>

        <div class="flex items-center gap-2.5 px-2.5 py-2 rounded-2xl bg-recessed">
          <div class="h-8 w-8 rounded-full bg-hero border border-accent-yellow/30 text-accent-yellow flex items-center justify-center text-[12px] font-semibold shrink-0">
            {{ (auth.user?.name || 'A').charAt(0).toUpperCase() }}
          </div>
          <div class="min-w-0 flex-1">
            <p class="text-[13px] font-medium text-ink truncate leading-tight">{{ auth.user?.name }}</p>
            <p class="text-[11.5px] text-ink-3 truncate">{{ auth.user?.email }}</p>
          </div>
          <button
            type="button"
            @click="signOut"
            title="Sign out"
            aria-label="Sign out"
            class="h-9 w-9 rounded-full flex items-center justify-center text-ink-2 hover:text-danger-700 hover:bg-danger-50 transition shrink-0"
          >
            <LogOut class="w-4 h-4" :stroke-width="1.75" />
          </button>
        </div>
      </div>
    </aside>

    <!-- Main column -->
    <div class="flex-1 flex flex-col min-w-0">
      <header class="bg-canvas/85 backdrop-blur-md sticky top-0 z-30 safe-top">
        <div class="h-14 lg:h-16 px-4 lg:px-6 flex items-center gap-2">
          <button
            class="lg:hidden h-11 w-11 -ml-2 rounded-full flex items-center justify-center text-ink hover:bg-recessed active:scale-95 transition"
            @click="drawerOpen = true"
            aria-label="Open menu"
          >
            <Menu class="w-5 h-5" :stroke-width="1.75" />
          </button>
          <h1 class="font-display text-[26px] lg:text-[28px] font-semibold tracking-[-0.01em] text-ink truncate flex-1 leading-none">
            {{ route.meta.title || 'Admin' }}
          </h1>

          <!-- Quick Search / Command Palette Trigger -->
          <button
            type="button"
            @click="openPalette"
            class="h-10 sm:px-3.5 w-10 sm:w-auto rounded-full sm:rounded-xl inline-flex items-center justify-center gap-2 text-[13px] text-ink-2 bg-surface border border-line hover:bg-recessed active:scale-95 transition"
            aria-label="Quick search (Ctrl+K)"
            title="Quick search (Ctrl+K)"
          >
            <Search class="w-4 h-4" :stroke-width="1.75" />
            <span class="hidden sm:inline">Search…</span>
            <kbd class="hidden md:inline-block px-1.5 py-0.5 text-[11px] font-medium rounded-md bg-recessed text-ink-3">⌘K</kbd>
          </button>

          <button
            type="button"
            @click="manualRefresh"
            class="h-10 w-10 rounded-full inline-flex items-center justify-center text-ink-2 hover:text-ink hover:bg-recessed active:scale-95 transition"
            title="Refresh data"
            aria-label="Refresh data"
          >
            <RefreshCw :class="['w-[18px] h-[18px]', admin.loadingCore ? 'animate-spin text-brand-500' : '']" :stroke-width="1.75" />
          </button>
        </div>
      </header>

      <main class="flex-1 px-4 lg:px-6 pt-1 pb-28 lg:pb-8 overflow-x-hidden space-y-4">
        <div class="lg:hidden">
          <InstallBanner subtitle="One tap from your phone whenever you need it." />
        </div>
        <div
          v-if="admin.coreError"
          role="alert"
          class="p-3.5 rounded-2xl bg-danger-50 text-danger-700 text-[13.5px] font-medium"
        >
          {{ admin.coreError }}
        </div>
        <slot />
      </main>
    </div>

    <!-- Floating Glassmorphic Capsule Bottom Tab Bar (mobile) -->
    <div class="fixed bottom-0 inset-x-0 z-30 pointer-events-none safe-bottom px-3 pb-3 lg:hidden">
      <nav
        aria-label="Primary"
        class="pointer-events-auto nav-capsule rounded-[26px] grid grid-cols-5 h-[64px] px-1 items-center"
      >
        <router-link
          v-for="tab in bottomTabs"
          :key="tab.name"
          :to="tab.to"
          :aria-current="route.name === tab.name ? 'page' : undefined"
          :class="[
            'flex flex-col items-center justify-center gap-1 min-h-[48px] rounded-[18px] text-[10.5px] font-medium relative transition-[background-color,border-color,color,transform] duration-200 active:scale-95',
            route.name === tab.name
              ? 'bg-hero text-accent-yellow border border-accent-yellow/25 dark:bg-accent-yellow/14 dark:border-accent-yellow/30 font-semibold'
              : 'text-ink-3 hover:text-ink',
          ]"
        >
          <span class="relative flex items-center justify-center">
            <component :is="tab.icon" class="w-[19px] h-[19px]" :stroke-width="route.name === tab.name ? 2.1 : 1.7" />
            <span
              v-if="tab.badge > 0"
              class="absolute -top-1 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-accent-yellow text-[#090A0C] text-[10px] font-bold flex items-center justify-center ring-2 ring-surface tabular-nums"
            >
              {{ tab.badge > 99 ? '99+' : tab.badge }}
            </span>
          </span>
          <span class="truncate max-w-full px-0.5 leading-none">{{ tab.label }}</span>
        </router-link>

        <button
          type="button"
          @click="drawerOpen = true"
          :class="[
            'flex flex-col items-center justify-center gap-1 min-h-[48px] rounded-[18px] text-[10.5px] font-medium relative transition-[background-color,border-color,color,transform] duration-200 active:scale-95',
            isMoreActive
              ? 'bg-hero text-accent-yellow border border-accent-yellow/25 dark:bg-accent-yellow/14 dark:border-accent-yellow/30 font-semibold'
              : 'text-ink-3 hover:text-ink',
          ]"
        >
          <MoreHorizontal class="w-[19px] h-[19px]" :stroke-width="isMoreActive ? 2.1 : 1.7" />
          <span class="leading-none">More</span>
        </button>
      </nav>
    </div>

    <!-- Command Palette (N7) -->
    <BaseModal
      v-if="paletteOpen"
      max-width-class="max-w-lg"
      aria-label="Quick search"
      @close="paletteOpen = false"
    >
      <div class="p-4 border-b border-line flex items-center gap-2.5">
        <Search class="w-4.5 h-4.5 text-ink-3 shrink-0" />
        <input
          v-model="paletteQuery"
          type="text"
          autofocus
          placeholder="Jump to a page, employee, site, or shift…"
          class="flex-1 bg-transparent text-[15px] text-ink placeholder:text-ink-3 focus:outline-none"
        />
        <button
          type="button"
          @click="paletteOpen = false"
          class="px-2 py-1 rounded-lg bg-recessed text-[11.5px] font-medium text-ink-2"
        >
          Esc
        </button>
      </div>
      <div class="max-h-80 overflow-y-auto p-2 space-y-0.5 safe-bottom">
        <p v-if="!paletteResults.length" class="p-6 text-center text-[13.5px] text-ink-3">
          No matches found.
        </p>
        <button
          v-for="item in paletteResults"
          :key="item.id"
          type="button"
          @click="goPalette(item)"
          class="w-full min-h-[48px] px-3 py-2.5 rounded-xl flex items-center gap-3 text-left hover:bg-recessed transition"
        >
          <component :is="item.icon" class="w-4 h-4 text-ink-3 shrink-0" />
          <div class="min-w-0 flex-1">
            <p class="text-[14px] font-medium text-ink truncate">{{ item.label }}</p>
            <p class="text-[12px] text-ink-3 truncate">{{ item.sub }}</p>
          </div>
          <span class="text-[11px] font-medium text-ink-3 px-2 py-0.5 rounded-full bg-recessed">
            {{ item.group }}
          </span>
        </button>
      </div>
    </BaseModal>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { useRoute } from 'vue-router';
import {
  ShieldAlert,
  Smartphone,
  RefreshCw,
  LogOut,
  Home,
  CalendarDays,
  UserRound,
  WifiOff,
} from 'lucide-vue-next';
import { ConfirmSheet, ToastHost, isInstalled, isLocalDev } from '@shared-ui';
import { useAuthStore } from './stores/auth.js';
import { useAttendanceStore } from './stores/attendance.js';
import { useSignOut } from './composables/useSignOut.js';
import EnrollFaceView from './views/EnrollFaceView.vue';
import InstallGateView from './components/InstallGateView.vue';
import WelcomeSplash from './components/WelcomeSplash.vue';

const route = useRoute();
const auth = useAuthStore();
const attendance = useAttendanceStore();
const signOut = useSignOut();

const isOnline = ref(typeof navigator !== 'undefined' ? navigator.onLine : true);
const onOnline = () => (isOnline.value = true);
const onOffline = () => (isOnline.value = false);

onMounted(() => {
  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOffline);
});

watch(
  () => [auth.isAuthenticated, auth.user?.active, auth.deviceBlocked, auth.user?.faceEnrolled],
  ([loggedIn, active, blocked, faceEnrolled]) => {
    if (loggedIn && active && !blocked && faceEnrolled) {
      attendance.startPolling(30000);
    } else {
      attendance.clear();
    }
  },
  { immediate: true },
);

const requiresInstall = computed(() => !isInstalled.value && !isLocalDev.value);

const showBottomNav = computed(
  () =>
    route.meta.tab &&
    auth.ready &&
    auth.user?.active &&
    !auth.bindingDevice &&
    !auth.deviceBlocked &&
    !auth.bindError &&
    (auth.user.role === 'admin' || auth.user.faceEnrolled),
);

const tabs = [
  { name: 'home', label: 'Home', to: '/', icon: Home },
  { name: 'history', label: 'History', to: '/history', icon: CalendarDays },
  { name: 'profile', label: 'Profile', to: '/profile', icon: UserRound },
];

onBeforeUnmount(() => {
  attendance.stopPolling();
  window.removeEventListener('online', onOnline);
  window.removeEventListener('offline', onOffline);
});
</script>

<template>
  <!-- Mandatory Installed-App Gate on production mobile/desktop browsers -->
  <InstallGateView v-if="requiresInstall" />

  <div v-else class="min-h-screen bg-canvas text-ink flex flex-col">
    <WelcomeSplash />

    <!-- Offline Banner -->
    <div
      v-if="!isOnline"
      role="alert"
      class="bg-warn-50 text-warn-700 text-[12.5px] font-medium px-4 py-2 flex items-center justify-center gap-2 safe-top"
    >
      <WifiOff class="w-4 h-4 shrink-0" />
      <span>You're offline. Reconnect to mark attendance.</span>
    </div>

    <router-view v-if="route.meta.public" v-slot="{ Component }">
      <Transition name="page" mode="out-in">
        <component :is="Component" />
      </Transition>
    </router-view>

    <div v-else-if="!auth.ready" class="flex-1 flex flex-col items-center justify-center gap-3 bg-canvas">
      <div class="w-6 h-6 border-2 border-line border-t-brand-500 rounded-full animate-spin" />
      <p class="text-[13px] text-ink-3">Just a moment…</p>
    </div>

    <!-- Deactivated account -->
    <div v-else-if="auth.user && !auth.user.active" class="flex-1 flex items-center justify-center p-6 bg-canvas">
      <div class="max-w-sm w-full card-surface p-7 text-center space-y-5">
        <div class="mx-auto h-13 w-13 rounded-2xl bg-danger-50 text-danger-700 flex items-center justify-center">
          <ShieldAlert class="w-6 h-6" :stroke-width="1.75" />
        </div>
        <div class="space-y-1.5">
          <h1 class="text-[20px] font-semibold tracking-[-0.025em] text-ink">Your account is paused</h1>
          <p class="text-[14px] text-ink-2 leading-relaxed">
            Reach out to your admin when you're ready to come back.
          </p>
        </div>
        <button @click="signOut" class="btn-obsidian w-full py-3 text-[14.5px]">
          Sign out
        </button>
      </div>
    </div>

    <!-- Binding device -->
    <div v-else-if="auth.bindingDevice" class="flex-1 flex flex-col items-center justify-center gap-3 p-6 bg-canvas">
      <div class="w-6 h-6 border-2 border-line border-t-brand-500 rounded-full animate-spin" />
      <p class="text-[14px] text-ink-2">Setting up this phone…</p>
    </div>

    <!-- Device locked -->
    <div v-else-if="auth.deviceBlocked" class="flex-1 flex items-center justify-center p-6 bg-canvas">
      <div class="max-w-sm w-full card-surface p-7 text-center space-y-5">
        <div class="mx-auto h-13 w-13 rounded-2xl bg-warn-50 text-warn-700 flex items-center justify-center">
          <Smartphone class="w-6 h-6" :stroke-width="1.75" />
        </div>
        <div class="space-y-1.5">
          <h1 class="text-[20px] font-semibold tracking-[-0.025em] text-ink">Different phone detected</h1>
          <p class="text-[14px] text-ink-2 leading-relaxed">
            This account is linked to another device
            <template v-if="auth.user?.deviceModel"> ({{ auth.user.deviceModel }})</template>.
            Ask your admin to reset it, then tap Try again.
          </p>
        </div>
        <div class="flex flex-col gap-2.5">
          <button @click="auth.refreshMe()" class="btn-primary w-full py-3 text-[14.5px]">
            <RefreshCw class="w-4 h-4" /> Try again
          </button>
          <button @click="signOut" class="btn-ghost w-full py-3 text-[14.5px]">
            <LogOut class="w-4 h-4" /> Sign out
          </button>
        </div>
      </div>
    </div>

    <!-- Bind error -->
    <div v-else-if="auth.bindError" class="flex-1 flex items-center justify-center p-6 bg-canvas">
      <div class="max-w-sm w-full card-surface p-7 text-center space-y-5">
        <div class="mx-auto h-13 w-13 rounded-2xl bg-warn-50 text-warn-700 flex items-center justify-center">
          <ShieldAlert class="w-6 h-6" :stroke-width="1.75" />
        </div>
        <div class="space-y-1.5">
          <h1 class="text-[20px] font-semibold tracking-[-0.025em] text-ink">Couldn't link this phone</h1>
          <p class="text-[14px] text-ink-2 leading-relaxed" role="alert">{{ auth.bindError }}</p>
        </div>
        <div class="flex flex-col gap-2.5">
          <button @click="auth.ensureDeviceBound()" class="btn-primary w-full py-3 text-[14.5px]">Try again</button>
          <button @click="signOut" class="btn-ghost w-full py-3 text-[14.5px]">Sign out</button>
        </div>
      </div>
    </div>

    <!-- First-time face setup -->
    <EnrollFaceView v-else-if="auth.user && auth.user.role !== 'admin' && !auth.user.faceEnrolled" />

    <!-- Main app -->
    <template v-else>
      <div :class="['flex-1 flex flex-col', showBottomNav ? 'pb-28' : '']">
        <router-view v-slot="{ Component }">
          <Transition name="page" mode="out-in">
            <component :is="Component" />
          </Transition>
        </router-view>
      </div>

      <!-- Floating Glassmorphic Capsule Bottom Navigation -->
      <div
        v-if="showBottomNav"
        class="fixed bottom-0 inset-x-0 z-30 pointer-events-none safe-bottom px-4 pb-3"
      >
        <nav
          aria-label="Primary"
          class="pointer-events-auto max-w-sm mx-auto nav-capsule rounded-[26px] grid grid-cols-3 h-[64px] px-1.5 items-center"
        >
          <router-link
            v-for="tab in tabs"
            :key="tab.name"
            :to="tab.to"
            :aria-current="route.name === tab.name ? 'page' : undefined"
            :class="[
              'relative flex flex-col items-center justify-center gap-1 min-h-[48px] rounded-[20px] text-[11px] font-medium transition-[background-color,border-color,color,transform] duration-200 active:scale-95',
              route.name === tab.name
                ? 'bg-hero text-accent-yellow border border-accent-yellow/25 dark:bg-accent-yellow/14 dark:border-accent-yellow/30 font-semibold'
                : 'text-ink-3 hover:text-ink',
            ]"
          >
            <component
              :is="tab.icon"
              class="w-[19px] h-[19px]"
              :stroke-width="route.name === tab.name ? 2.1 : 1.7"
            />
            <span class="leading-none">{{ tab.label }}</span>
          </router-link>
        </nav>
      </div>
    </template>

    <ConfirmSheet />
    <ToastHost />
  </div>
</template>

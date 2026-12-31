<script setup>
import { LogOut, ScanFace, Smartphone, Clock, IndianRupee } from 'lucide-vue-next';
import { formatCurrency, hasWageRates } from '@shared';
import { SegmentedControl, useTheme } from '@shared-ui';
import { useAuthStore } from '../stores/auth.js';
import { useAttendanceStore } from '../stores/attendance.js';
import { useSignOut } from '../composables/useSignOut.js';

const auth = useAuthStore();
const attendance = useAttendanceStore();
const { preference, setTheme } = useTheme();
const signOut = useSignOut();

const themeOptions = [
  { value: 'system', label: 'Auto' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];
</script>

<template>
  <div class="min-h-screen bg-canvas flex flex-col safe-top">
    <main class="flex-1 w-full max-w-md mx-auto px-5 pt-7 pb-8 space-y-5">
      <h1 class="font-display text-[32px] font-semibold tracking-[-0.01em] text-ink leading-none px-0.5">Profile</h1>

      <!-- Identity Card -->
      <section class="card-surface p-5 flex items-center gap-4">
        <div class="h-16 w-16 rounded-2xl bg-hero border border-accent-yellow/30 text-accent-yellow flex items-center justify-center text-[20px] font-semibold shrink-0 overflow-hidden shadow-[0_10px_24px_-12px_rgba(253,224,71,0.3)]">
          <img
            v-if="auth.user?.faceUrl"
            :src="auth.user.faceUrl"
            :alt="auth.user.name"
            class="w-full h-full object-cover"
          />
          <span v-else>{{ (auth.user?.name || 'S').charAt(0).toUpperCase() }}</span>
        </div>
        <div class="min-w-0 flex-1">
          <p class="text-[18px] font-semibold tracking-[-0.025em] text-ink truncate">{{ auth.user?.name }}</p>
          <p class="text-[13.5px] text-ink-2 truncate">{{ auth.user?.email }}</p>
          <p class="text-[12px] text-ink-3 capitalize mt-0.5">
            {{ auth.user?.role }}<template v-if="auth.user?.employeeCode"> · {{ auth.user.employeeCode }}</template>
          </p>
        </div>
      </section>

      <!-- Account Details -->
      <section class="card-surface px-5 py-1 divide-y divide-line text-[14px]">
        <div class="py-3.5 flex items-center gap-3">
          <ScanFace class="w-4.5 h-4.5 text-brand-500 dark:text-accent-yellow shrink-0" :stroke-width="1.75" />
          <span class="text-ink-2 flex-1">Face verification</span>
          <span class="font-medium text-ink">{{ auth.user?.faceEnrolled ? 'Enrolled' : 'Pending' }}</span>
        </div>

        <div class="py-3.5 flex items-center gap-3">
          <Smartphone class="w-4.5 h-4.5 text-ink-3 shrink-0" :stroke-width="1.75" />
          <span class="text-ink-2 flex-1">Linked phone</span>
          <span class="font-medium text-ink truncate max-w-[160px]">{{ auth.user?.deviceModel || 'This browser' }}</span>
        </div>

        <div v-if="attendance.myShift" class="py-3.5 flex items-center gap-3">
          <Clock class="w-4.5 h-4.5 text-ink-3 shrink-0" :stroke-width="1.75" />
          <span class="text-ink-2 flex-1">Shift</span>
          <span class="font-medium text-ink tabular-nums">{{ attendance.myShift.start }} – {{ attendance.myShift.end }}</span>
        </div>

        <div v-if="hasWageRates(auth.user)" class="py-3.5 flex items-center gap-3">
          <IndianRupee class="w-4.5 h-4.5 text-success-700 dark:text-accent-yellow shrink-0" :stroke-width="1.75" />
          <span class="text-ink-2 flex-1">Daily rate</span>
          <span class="font-medium text-ink tabular-nums">{{ formatCurrency(auth.user.dailyWage) }}/day</span>
        </div>
      </section>

      <!-- Appearance -->
      <section class="card-surface p-5 space-y-3">
        <div>
          <p class="text-[14px] font-medium text-ink">Appearance</p>
          <p class="text-[12.5px] text-ink-3 mt-0.5">Match your phone or pick a theme.</p>
        </div>
        <SegmentedControl
          :model-value="preference"
          :options="themeOptions"
          aria-label="Appearance theme"
          @update:model-value="setTheme"
        />
      </section>

      <p class="text-[12.5px] text-ink-3 text-center px-2">
        Need to reset your face, phone, or password? Ask your admin.
      </p>

      <button type="button" @click="signOut" class="btn-ghost w-full py-3.5 text-[14.5px] text-danger-700">
        <LogOut class="w-4 h-4" />
        Sign out
      </button>

      <div class="w-16 mx-auto atelier-divider" />
      <p class="text-[11px] uppercase tracking-[0.2em] text-ink-3 text-center pb-2">LE-Crown Interiors · v1.0</p>
    </main>
  </div>
</template>

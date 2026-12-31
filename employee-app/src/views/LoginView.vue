<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { Eye, EyeOff } from 'lucide-vue-next';
import { BrandLogo, InstallBanner } from '@shared-ui';
import { useAuthStore } from '../stores/auth.js';

const router = useRouter();
const auth = useAuthStore();

const email = ref('');
const password = ref('');
const showPassword = ref(false);
const busy = ref(false);
const error = ref('');
const emailTouched = ref(false);

async function submit() {
  emailTouched.value = true;
  if (!email.value.trim() || !email.value.includes('@')) {
    error.value = 'Enter a valid email address.';
    return;
  }
  error.value = '';
  busy.value = true;
  try {
    await auth.login(email.value, password.value);
    router.push('/');
  } catch (e) {
    error.value = e.message || 'That email or password didn’t match.';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="min-h-screen flex flex-col items-center justify-center px-6 py-12 bg-canvas relative overflow-hidden safe-top safe-bottom">
    <!-- Subtle warm golden showroom spotlight -->
    <div
      aria-hidden="true"
      class="pointer-events-none fixed -top-36 left-1/2 -translate-x-1/2 w-[560px] h-[380px] rounded-full opacity-28 dark:opacity-30 blur-3xl"
      style="background: radial-gradient(circle, #FACC15 0%, rgba(14,83,72,0.28) 54%, transparent 72%)"
    />

    <div class="relative w-full max-w-[368px] space-y-8">
      <div class="text-center space-y-5">
        <div class="flex justify-center">
          <BrandLogo size="lg" :show-wordmark="true" :stacked="true" />
        </div>
        <div class="w-14 mx-auto atelier-divider" />
        <div class="space-y-1.5">
          <h1 class="font-display text-[34px] font-semibold tracking-[-0.015em] text-ink leading-[1.08]">
            Welcome back.
          </h1>
          <p class="text-[14px] text-ink-2">
            Verified attendance for your workday.
          </p>
        </div>
      </div>

      <form @submit.prevent="submit" novalidate class="card-surface p-6 sm:p-7 space-y-5">
        <div class="space-y-4">
          <div class="space-y-1.5">
            <label for="emp-email" class="block text-[12.5px] font-medium text-ink-2">
              Email
            </label>
            <input
              id="emp-email"
              v-model="email"
              type="email"
              required
              autofocus
              autocomplete="username"
              placeholder="you@company.com"
              @blur="emailTouched = true"
              class="input-lux"
            />
            <p
              v-if="emailTouched && email && !email.includes('@')"
              class="text-[12px] text-danger-700"
            >
              Please enter a valid email.
            </p>
          </div>

          <div class="space-y-1.5">
            <label for="emp-password" class="block text-[12.5px] font-medium text-ink-2">
              Password
            </label>
            <div class="relative">
              <input
                id="emp-password"
                v-model="password"
                :type="showPassword ? 'text' : 'password'"
                required
                autocomplete="current-password"
                placeholder="Enter password"
                class="input-lux pr-12"
              />
              <button
                type="button"
                @click="showPassword = !showPassword"
                class="absolute inset-y-0 right-0 w-11 flex items-center justify-center text-ink-3 hover:text-ink transition"
                :aria-label="showPassword ? 'Hide password' : 'Show password'"
              >
                <EyeOff v-if="showPassword" class="w-4 h-4" />
                <Eye v-else class="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <p
          v-if="error"
          role="alert"
          class="text-[13px] text-danger-700 bg-danger-50 rounded-xl px-3.5 py-2.5 text-center font-medium"
        >
          {{ error }}
        </p>

        <button type="submit" :disabled="busy" class="btn-obsidian w-full py-3.5 text-[15px] disabled:opacity-50">
          {{ busy ? 'Signing in…' : 'Sign in' }}
        </button>

        <p class="text-[12.5px] text-center text-ink-3">
          Need a reset? Ask your admin to set a new password.
        </p>
      </form>

      <InstallBanner />
    </div>
  </div>
</template>

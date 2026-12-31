<script setup>
import { ref } from 'vue';
import {
  Check,
  Copy,
  Download,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
} from 'lucide-vue-next';
import {
  BrandLogo,
  canInstall,
  isAndroid,
  isIosOtherBrowser,
  isIosSafari,
  promptInstall,
} from '@shared-ui';

const installing = ref(false);
const installedNow = ref(false);
const copied = ref(false);

async function installApp() {
  installing.value = true;
  try {
    const accepted = await promptInstall();
    if (accepted) installedNow.value = true;
  } finally {
    installing.value = false;
  }
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(window.location.origin);
    copied.value = true;
    setTimeout(() => (copied.value = false), 2200);
  } catch {
    // ignore clipboard errors
  }
}
</script>

<template>
  <div class="min-h-screen bg-[#0C0E10] text-white flex flex-col items-center justify-center px-6 py-12 relative overflow-hidden safe-top safe-bottom">
    <!-- Warm architectural gold aura -->
    <div
      aria-hidden="true"
      class="pointer-events-none fixed -top-36 left-1/2 -translate-x-1/2 w-[560px] h-[380px] rounded-full opacity-35 blur-3xl"
      style="background: radial-gradient(circle, #FACC15 0%, rgba(14,83,72,0.35) 52%, transparent 72%)"
    />
    <div
      aria-hidden="true"
      class="pointer-events-none fixed -bottom-44 left-1/2 -translate-x-1/2 w-[480px] h-[300px] rounded-full opacity-20 blur-3xl"
      style="background: radial-gradient(circle, #1D8A78 0%, transparent 70%)"
    />

    <div class="relative w-full max-w-[380px] space-y-8 text-center">
      <!-- Custom LE-Crown Interiors Brand Mark & Wordmark -->
      <div class="space-y-4">
        <div class="flex justify-center">
          <BrandLogo size="lg" :show-wordmark="true" :stacked="true" :dark="true" />
        </div>
        <div class="h-px w-16 mx-auto bg-gradient-to-r from-transparent via-accent-yellow/60 to-transparent" />
        <div class="space-y-2 pt-1">
          <h1 class="font-display text-[32px] font-semibold tracking-[-0.01em] text-white leading-[1.12]">
            Install our app to continue
          </h1>
          <p class="text-[14px] text-white/65 leading-relaxed">
            For secure check-ins, camera verification, and GPS accuracy, LE-Crown Interiors runs as an installed app on your phone.
          </p>
        </div>
      </div>

      <!-- Device-aware install instructions card -->
      <div class="rounded-[24px] bg-[#15181B]/95 border border-white/10 p-6 text-left space-y-5 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.75)]">
        <!-- Installed confirmation right after Android prompt accepted -->
        <div v-if="installedNow" class="text-center space-y-3 py-2">
          <div class="mx-auto h-12 w-12 rounded-full bg-accent-yellow/15 border border-accent-yellow/40 text-accent-yellow flex items-center justify-center">
            <Check class="w-6 h-6" :stroke-width="2.4" />
          </div>
          <p class="text-[15.5px] font-semibold text-white">LE-Crown is installed</p>
          <p class="text-[13px] text-white/65 leading-relaxed">
            Close this browser tab and open the <span class="text-accent-yellow font-medium">LE-Crown</span> icon from your Home Screen.
          </p>
        </div>

        <!-- One-tap install prompt (Android Chrome / Edge / supported browsers) -->
        <div v-else-if="canInstall" class="space-y-4 text-center">
          <button
            type="button"
            :disabled="installing"
            @click="installApp"
            class="w-full min-h-[52px] rounded-full bg-accent-yellow text-[#111315] text-[15px] font-semibold inline-flex items-center justify-center gap-2 shadow-[0_14px_32px_-12px_rgba(253,224,71,0.5)] hover:bg-accent-yellow-strong active:scale-[0.985] transition disabled:opacity-60"
          >
            <Download class="w-4.5 h-4.5" :stroke-width="2.2" />
            {{ installing ? 'Opening installer…' : 'Install LE-Crown App' }}
          </button>
          <p class="text-[12.5px] text-white/55">
            After installing, open <span class="text-white/85 font-medium">LE-Crown</span> from your Home Screen.
          </p>
        </div>

        <!-- iPhone / iPad Safari -->
        <div v-else-if="isIosSafari" class="space-y-4">
          <p class="text-[12px] uppercase tracking-[0.16em] text-accent-yellow font-semibold">
            iPhone · 2 quick steps
          </p>
          <ol class="space-y-3.5 text-[13.5px] text-white/85">
            <li class="flex items-start gap-3">
              <span class="h-7 w-7 rounded-full bg-accent-yellow/15 border border-accent-yellow/35 text-accent-yellow flex items-center justify-center shrink-0 mt-0.5">
                <Share class="w-3.5 h-3.5" />
              </span>
              <span>Tap the <strong class="text-white">Share</strong> button at the bottom of Safari.</span>
            </li>
            <li class="flex items-start gap-3">
              <span class="h-7 w-7 rounded-full bg-accent-yellow/15 border border-accent-yellow/35 text-accent-yellow flex items-center justify-center shrink-0 mt-0.5">
                <PlusSquare class="w-3.5 h-3.5" />
              </span>
              <span>Scroll down and tap <strong class="text-white">Add to Home Screen</strong>, then <strong class="text-white">Add</strong>.</span>
            </li>
            <li class="flex items-start gap-3">
              <span class="h-7 w-7 rounded-full bg-accent-yellow/15 border border-accent-yellow/35 text-accent-yellow flex items-center justify-center shrink-0 mt-0.5">
                <Smartphone class="w-3.5 h-3.5" />
              </span>
              <span>Open <strong class="text-accent-yellow">LE-Crown</strong> from your Home Screen to sign in.</span>
            </li>
          </ol>
        </div>

        <!-- iPhone in-app / non-Safari browser (WhatsApp, Chrome, Gmail) -->
        <div v-else-if="isIosOtherBrowser" class="space-y-4">
          <p class="text-[12px] uppercase tracking-[0.16em] text-accent-yellow font-semibold">
            Open in Safari first
          </p>
          <p class="text-[13.5px] text-white/75 leading-relaxed">
            On iPhone, apps can only be installed from <strong class="text-white">Safari</strong>. Copy this link and open it in Safari, then tap <strong class="text-white">Share → Add to Home Screen</strong>.
          </p>
          <button
            type="button"
            @click="copyLink"
            class="w-full min-h-[46px] rounded-full bg-accent-yellow text-[#111315] text-[14px] font-semibold inline-flex items-center justify-center gap-2 hover:bg-accent-yellow-strong active:scale-[0.985] transition"
          >
            <Check v-if="copied" class="w-4 h-4" />
            <Copy v-else class="w-4 h-4" />
            {{ copied ? 'Link copied!' : 'Copy app link' }}
          </button>
        </div>

        <!-- Android fallback (in-app browser or prompt not yet fired) -->
        <div v-else-if="isAndroid" class="space-y-4">
          <p class="text-[12px] uppercase tracking-[0.16em] text-accent-yellow font-semibold">
            Android · Install steps
          </p>
          <ol class="space-y-3.5 text-[13.5px] text-white/85">
            <li class="flex items-start gap-3">
              <span class="h-7 w-7 rounded-full bg-accent-yellow/15 border border-accent-yellow/35 text-accent-yellow flex items-center justify-center shrink-0 mt-0.5">
                <MoreVertical class="w-3.5 h-3.5" />
              </span>
              <span>Open the browser menu (<strong class="text-white">⋮</strong>) in the top-right corner of Chrome.</span>
            </li>
            <li class="flex items-start gap-3">
              <span class="h-7 w-7 rounded-full bg-accent-yellow/15 border border-accent-yellow/35 text-accent-yellow flex items-center justify-center shrink-0 mt-0.5">
                <Download class="w-3.5 h-3.5" />
              </span>
              <span>Tap <strong class="text-white">Install app</strong> or <strong class="text-white">Add to Home screen</strong>.</span>
            </li>
            <li class="flex items-start gap-3">
              <span class="h-7 w-7 rounded-full bg-accent-yellow/15 border border-accent-yellow/35 text-accent-yellow flex items-center justify-center shrink-0 mt-0.5">
                <Smartphone class="w-3.5 h-3.5" />
              </span>
              <span>Open <strong class="text-accent-yellow">LE-Crown</strong> from your Home Screen to sign in.</span>
            </li>
          </ol>
          <button
            type="button"
            @click="copyLink"
            class="w-full min-h-[42px] rounded-full bg-white/10 text-white text-[13px] font-medium inline-flex items-center justify-center gap-2 hover:bg-white/15 active:scale-[0.985] transition"
          >
            <Check v-if="copied" class="w-3.5 h-3.5 text-accent-yellow" />
            <Copy v-else class="w-3.5 h-3.5" />
            {{ copied ? 'Link copied — open in Chrome' : 'Copy link to open in Chrome' }}
          </button>
        </div>

        <!-- Desktop browser -->
        <div v-else class="space-y-4 text-center">
          <div class="mx-auto h-11 w-11 rounded-2xl bg-accent-yellow/15 border border-accent-yellow/30 text-accent-yellow flex items-center justify-center">
            <Smartphone class="w-5 h-5" />
          </div>
          <div class="space-y-1">
            <p class="text-[14.5px] font-semibold text-white">Open on your mobile phone</p>
            <p class="text-[13px] text-white/65 leading-relaxed">
              Visit this link in <strong class="text-white">Chrome (Android)</strong> or <strong class="text-white">Safari (iPhone)</strong> to install the LE-Crown Interiors app.
            </p>
          </div>
          <button
            type="button"
            @click="copyLink"
            class="w-full min-h-[44px] rounded-full bg-accent-yellow text-[#111315] text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 hover:bg-accent-yellow-strong active:scale-[0.985] transition"
          >
            <Check v-if="copied" class="w-4 h-4" />
            <Copy v-else class="w-4 h-4" />
            {{ copied ? 'Link copied!' : 'Copy app link' }}
          </button>
        </div>
      </div>

      <p class="text-[12px] text-white/45 leading-relaxed">
        Already installed? Close this tab and open the <span class="text-white/75 font-medium">LE-Crown</span> icon from your Home Screen.
      </p>
    </div>
  </div>
</template>

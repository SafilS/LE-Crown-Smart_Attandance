import { ref } from 'vue';

export const canInstall = ref(false);
export const isInstalled = ref(false);
export const isIosSafari = ref(false);

let deferredPrompt = null;
let initialized = false;

export function initPwaInstall() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  const standalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;
  isInstalled.value = standalone;

  const ua = navigator.userAgent || '';
  isIosSafari.value = /iP(hone|od|ad)/.test(ua) && !/CriOS|FxiOS/.test(ua);

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    canInstall.value = true;
  });

  window.addEventListener('appinstalled', () => {
    isInstalled.value = true;
    canInstall.value = false;
    deferredPrompt = null;
  });

  // Automatically reload once when a new service worker activates after a deploy
  // so users never get stuck on a stale cached bundle or old API URL.
  if ('serviceWorker' in navigator) {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloading) return;
      reloading = true;
      window.location.reload();
    });
  }
}

export async function promptInstall() {
  if (!deferredPrompt) return false;
  deferredPrompt.prompt();
  const choice = await deferredPrompt.userChoice;
  deferredPrompt = null;
  canInstall.value = false;
  return choice?.outcome === 'accepted';
}

import { ref } from 'vue';

export const canInstall = ref(false);
export const isInstalled = ref(false);
export const isIos = ref(false);
export const isIosSafari = ref(false);
export const isIosOtherBrowser = ref(false);
export const isAndroid = ref(false);
export const isLocalDev = ref(false);

let deferredPrompt = null;
let initialized = false;

function checkStandalone() {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

export function initPwaInstall() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  isInstalled.value = checkStandalone();
  const host = window.location.hostname || '';
  isLocalDev.value = host === 'localhost' || host === '127.0.0.1';

  const ua = navigator.userAgent || '';
  const touchMac = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  const iosDevice = /iP(hone|od|ad)/.test(ua) || touchMac;
  const otherIosBrowser = /CriOS|FxiOS|EdgiOS|OPiOS|FBAN|FBAV|Instagram|WhatsApp|Line/i.test(ua);

  isIos.value = iosDevice;
  isIosSafari.value = iosDevice && !otherIosBrowser;
  isIosOtherBrowser.value = iosDevice && otherIosBrowser;
  isAndroid.value = /Android/i.test(ua);

  const mq = window.matchMedia?.('(display-mode: standalone)');
  mq?.addEventListener?.('change', (e) => {
    isInstalled.value = Boolean(e.matches) || window.navigator.standalone === true;
  });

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

const DEVICE_ID_KEY = 'sa_device_id';

function generateUuid() {
  if (crypto?.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function detectDeviceModel() {
  const uaData = navigator.userAgentData;
  if (uaData) {
    const platform = uaData.platform || 'Web';
    const brands = uaData.brands?.find((b) => !b.brand.includes('Not'))?.brand || 'Browser';
    return `${platform} (${brands})${uaData.mobile ? ' Mobile' : ''}`.slice(0, 100);
  }
  const ua = navigator.userAgent || 'Web Browser';
  const match = ua.match(/\(([^)]+)\)/);
  const label = match ? match[1].split(';').slice(0, 2).join(' ').trim() : ua;
  return `Web · ${label}`.slice(0, 100);
}

/** Persistent per-browser device identity stored in localStorage. */
export function getDeviceIdentity() {
  let id = null;
  try {
    id = localStorage.getItem(DEVICE_ID_KEY);
    if (!id) {
      id = generateUuid();
      localStorage.setItem(DEVICE_ID_KEY, id);
    }
  } catch {
    id = generateUuid();
  }
  return { id, model: detectDeviceModel() };
}

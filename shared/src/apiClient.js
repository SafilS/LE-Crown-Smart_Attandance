export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

const API_OVERRIDE_KEY = 'sa_api_url_override';

function isAllowedApiUrl(raw) {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:') return true;
    return (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    );
  } catch {
    return false;
  }
}

function readApiUrlOverride() {
  if (typeof window === 'undefined') return '';
  try {
    const url = new URL(window.location.href);
    const param = url.searchParams.get('api');
    if (param !== null) {
      const trimmed = param.trim().replace(/\/+$/, '');
      if (trimmed === '' || trimmed.toLowerCase() === 'reset') {
        localStorage.removeItem(API_OVERRIDE_KEY);
      } else if (isAllowedApiUrl(trimmed)) {
        localStorage.setItem(API_OVERRIDE_KEY, trimmed);
      }
      url.searchParams.delete('api');
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    }
    const stored = (localStorage.getItem(API_OVERRIDE_KEY) || '').trim().replace(/\/+$/, '');
    return stored && isAllowedApiUrl(stored) ? stored : '';
  } catch {
    return '';
  }
}

export function createApiClient({ baseUrl = '', storageKey = 'sa_token' } = {}) {
  const defaultBase = baseUrl.replace(/\/+$/, '');
  const getBase = () => readApiUrlOverride() || defaultBase;

  const getToken = () => {
    try {
      return localStorage.getItem(storageKey);
    } catch {
      return null;
    }
  };

  const setToken = (token) => {
    try {
      if (token) localStorage.setItem(storageKey, token);
      else localStorage.removeItem(storageKey);
    } catch {
      // ignore storage errors
    }
  };

  function buildUrl(path, query) {
    const base = getBase();
    const url = new URL(`${base}${path}`, window.location.origin);
    if (query) {
      for (const [k, v] of Object.entries(query)) {
        if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
      }
    }
    return base ? url.toString() : `${url.pathname}${url.search}`;
  }

  async function request(method, path, { query, body, formData } = {}) {
    const headers = {};
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;

    const init = { method, headers };
    if (formData) {
      init.body = formData;
    } else if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(body);
    }

    let res;
    try {
      res = await fetch(buildUrl(path, query), init);
    } catch {
      throw new ApiError(0, 'Cannot reach server. Check your internet connection.');
    }

    if (res.status === 204) return null;
    let payload = null;
    const text = await res.text();
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = { error: text };
      }
    }
    if (!res.ok) {
      throw new ApiError(res.status, payload?.error || `Request failed (${res.status})`);
    }
    return payload;
  }

  return {
    getToken,
    setToken,
    get: (path, query) => request('GET', path, { query }),
    post: (path, body) => request('POST', path, { body }),
    put: (path, body) => request('PUT', path, { body }),
    del: (path) => request('DELETE', path),
    postPhoto: (path, { blob, filename = 'selfie.jpg', fields = {}, extraFiles = [] }) => {
      const formData = new FormData();
      for (const [k, v] of Object.entries(fields)) {
        if (v !== undefined && v !== null) formData.append(k, String(v));
      }
      formData.append('photo', blob, filename);
      for (const item of extraFiles) {
        if (item?.blob) formData.append(item.field, item.blob, item.filename);
      }
      return request('POST', path, { formData });
    },
  };
}

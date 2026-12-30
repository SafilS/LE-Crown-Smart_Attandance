import { badRequest } from './errors.js';

const ALLOWED_HOST_RE =
  /^(maps\.app\.goo\.gl|goo\.gl|g\.page|(www\.|maps\.)?google\.[a-z]{2,3}(\.[a-z]{2})?)$/i;
const SHORT_HOST_RE = /^(maps\.app\.goo\.gl|goo\.gl|g\.page)$/i;
const COORD_PAIR_RE = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/;
const MAX_REDIRECTS = 6;

export function isAllowedMapHost(hostname) {
  return typeof hostname === 'string' && ALLOWED_HOST_RE.test(hostname.trim());
}

function validPair(lat, lng) {
  const la = Number(lat);
  const ln = Number(lng);
  if (!Number.isFinite(la) || !Number.isFinite(ln)) return null;
  if (Math.abs(la) > 90 || Math.abs(ln) > 180) return null;
  return { lat: la, lng: ln };
}

/**
 * Extracts { lat, lng } from a raw coordinate string or Google Maps URL.
 * Prefers exact place pin (!3d...!4d...) over viewport center (@lat,lng).
 */
export function extractCoordsFromUrl(input) {
  if (!input || typeof input !== 'string') return null;
  const trimmed = input.trim();

  // Direct "lat, lng" string
  const rawMatch = trimmed.match(COORD_PAIR_RE);
  if (rawMatch) return validPair(rawMatch[1], rawMatch[2]);

  // Priority 1: last exact place pin (!3d<lat>!4d<lng>)
  const pinMatches = [...trimmed.matchAll(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/g)];
  if (pinMatches.length) {
    const last = pinMatches[pinMatches.length - 1];
    const pair = validPair(last[1], last[2]);
    if (pair) return pair;
  }

  // Priority 2: query parameters
  try {
    const u = new URL(trimmed);
    for (const key of ['q', 'll', 'query', 'destination', 'center', 'sll', 'daddr']) {
      const val = u.searchParams.get(key);
      if (!val) continue;
      const m = val.match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
      if (m) {
        const pair = validPair(m[1], m[2]);
        if (pair) return pair;
      }
    }
  } catch {
    // not a full URL, fall through to regexes
  }

  // Priority 3: viewport center (@lat,lng)
  const atMatch = trimmed.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  if (atMatch) {
    const pair = validPair(atMatch[1], atMatch[2]);
    if (pair) return pair;
  }

  // Priority 4: /search/lat,lng or /place/lat,lng
  const pathMatch = trimmed.match(/\/(?:search|place)\/(-?\d+(?:\.\d+)?),\s*\+?(-?\d+(?:\.\d+)?)/i);
  if (pathMatch) {
    const pair = validPair(pathMatch[1], pathMatch[2]);
    if (pair) return pair;
  }

  return null;
}

/**
 * Decodes human-readable place name and address from /maps/place/<segment>/.
 */
export function extractPlaceFromUrl(urlStr) {
  if (!urlStr || typeof urlStr !== 'string') return { placeName: '', address: '' };
  const match = urlStr.match(/\/maps\/place\/([^/?#]+)/i);
  if (!match) return { placeName: '', address: '' };

  let decoded = '';
  try {
    decoded = decodeURIComponent(match[1].replace(/\+/g, ' ')).trim();
  } catch {
    return { placeName: '', address: '' };
  }

  // Ignore raw decimal or DMS coordinate segments
  if (!decoded || COORD_PAIR_RE.test(decoded) || /\d+°\d+'/.test(decoded)) {
    return { placeName: '', address: '' };
  }

  const placeName = decoded.split(',')[0].trim();
  return { placeName, address: decoded };
}

function extractUrlFromText(text) {
  const m = String(text || '').match(/https?:\/\/[^\s"'<>]+/i);
  return m ? m[0].replace(/[),.;]+$/, '') : '';
}

function extractCoordsFromHtml(html) {
  if (!html || typeof html !== 'string') return null;
  const pinMatches = [...html.matchAll(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/g)];
  if (pinMatches.length) {
    const last = pinMatches[pinMatches.length - 1];
    const pair = validPair(last[1], last[2]);
    if (pair) return pair;
  }
  const paramMatch = html.match(/[?&](?:center|ll)=(-?\d+(?:\.\d+)?)(?:%2C|,)(-?\d+(?:\.\d+)?)/i);
  if (paramMatch) {
    const pair = validPair(paramMatch[1], paramMatch[2]);
    if (pair) return pair;
  }
  const atMatch = html.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  if (atMatch) {
    const pair = validPair(atMatch[1], atMatch[2]);
    if (pair) return pair;
  }
  return null;
}

/**
 * Resolves a Google Maps URL (including shortened maps.app.goo.gl links) or
 * Android share snippet into { lat, lng, placeName, address, resolvedUrl }.
 */
export async function resolveGoogleMapsUrl(rawInput, { fetchImpl = fetch } = {}) {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) throw badRequest('Paste a Google Maps link or coordinates.');

  // Direct "lat, lng"
  const rawPair = trimmed.match(COORD_PAIR_RE);
  if (rawPair) {
    const coords = validPair(rawPair[1], rawPair[2]);
    if (!coords) throw badRequest('Coordinates are out of range.');
    return { ...coords, placeName: '', address: '', resolvedUrl: '' };
  }

  const candidate = extractUrlFromText(trimmed) || trimmed;
  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    throw badRequest('Enter a valid Google Maps URL or lat, lng coordinates.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw badRequest('Only http and https Google Maps links are supported.');
  }
  if (!isAllowedMapHost(parsed.hostname)) {
    throw badRequest('Only Google Maps links are supported.');
  }

  // Fast path: full Google Maps URL already containing coordinates
  if (!SHORT_HOST_RE.test(parsed.hostname)) {
    const directCoords = extractCoordsFromUrl(parsed.href);
    if (directCoords) {
      const place = extractPlaceFromUrl(parsed.href);
      return { ...directCoords, ...place, resolvedUrl: parsed.href };
    }
  }

  let currentUrl = parsed.href;
  let bestPlace = extractPlaceFromUrl(currentUrl);

  for (let hop = 0; hop < MAX_REDIRECTS; hop++) {
    let hopUrl;
    try {
      hopUrl = new URL(currentUrl);
    } catch {
      break;
    }
    if ((hopUrl.protocol !== 'http:' && hopUrl.protocol !== 'https:') || !isAllowedMapHost(hopUrl.hostname)) {
      throw badRequest('Link redirected outside Google Maps.');
    }

    let response;
    try {
      response = await fetchImpl(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; SmartAttendance/1.0)',
          Accept: 'text/html,application/xhtml+xml',
        },
        signal: AbortSignal.timeout(8000),
      });
    } catch (e) {
      throw badRequest(
        e?.name === 'TimeoutError'
          ? 'Timed out while resolving the Google Maps link.'
          : 'Could not reach Google Maps to expand that link.',
      );
    }

    const location = response.headers?.get?.('location');
    if (response.status >= 300 && response.status < 400 && location) {
      const nextUrl = new URL(location, currentUrl).href;
      const place = extractPlaceFromUrl(nextUrl);
      if (place.address) bestPlace = place;

      const coords = extractCoordsFromUrl(nextUrl);
      if (coords) {
        return { ...coords, ...bestPlace, resolvedUrl: nextUrl };
      }
      currentUrl = nextUrl;
      continue;
    }

    // Reached final response: check URL then scan HTML
    const urlCoords = extractCoordsFromUrl(currentUrl);
    if (urlCoords) {
      return { ...urlCoords, ...bestPlace, resolvedUrl: currentUrl };
    }

    if (typeof response.text === 'function') {
      const html = await response.text();
      const htmlCoords = extractCoordsFromHtml(html);
      if (htmlCoords) {
        return { ...htmlCoords, ...bestPlace, resolvedUrl: currentUrl };
      }
    }
    break;
  }

  throw badRequest('Could not extract coordinates from that Google Maps link.');
}

const EARTH_RADIUS_M = 6371000;
const toRad = (deg) => (deg * Math.PI) / 180;

/** Great-circle distance in metres (Haversine formula). */
export function distanceMeters(lat1, lng1, lat2, lng2) {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(a)));
}

/**
 * Finds the best site for a coordinate. Prefers the closest site whose radius
 * contains the point; otherwise returns the closest site overall.
 */
export function nearestSite(lat, lng, sites) {
  if (!sites?.length) return null;
  let bestInside = null;
  let bestAny = null;
  for (const site of sites) {
    const distance = distanceMeters(lat, lng, site.lat, site.lng);
    const inside = distance <= site.radiusMeters;
    const candidate = { site, distance, inside };
    if (inside && (!bestInside || distance < bestInside.distance)) {
      bestInside = candidate;
    }
    if (!bestAny || distance < bestAny.distance) {
      bestAny = candidate;
    }
  }
  return bestInside ?? bestAny;
}

export class LocationError extends Error {
  constructor(message, code = null) {
    super(message);
    this.name = 'LocationError';
    this.code = code;
  }
}

/** High-accuracy GPS fix via browser Geolocation API. */
export function getCurrentPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new LocationError('Location is not supported in this browser.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy ?? 0,
        });
      },
      (err) => {
        switch (err.code) {
          case err.PERMISSION_DENIED:
            reject(
              new LocationError(
                'Location permission was denied. Enable location access for this site in browser settings and retry.',
                err.code,
              ),
            );
            break;
          case err.POSITION_UNAVAILABLE:
            reject(
              new LocationError(
                'Could not determine your location. Turn on GPS and move near an open area.',
                err.code,
              ),
            );
            break;
          case err.TIMEOUT:
            reject(
              new LocationError(
                'Getting GPS location timed out. Move to a spot with better signal and retry.',
                err.code,
              ),
            );
            break;
          default:
            reject(new LocationError(err.message || 'Location check failed.', err.code));
        }
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    );
  });
}

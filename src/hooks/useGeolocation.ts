import { useEffect, useState } from 'react';

export interface DevicePosition {
  latitude: number;
  longitude: number;
  accuracy: number;
  timestamp: number;
}

interface GeolocationState {
  position: DevicePosition | null;
  error: string | null;
  loading: boolean;
}

/**
 * Live device position via watchPosition.
 *
 * watchPosition, not getCurrentPosition: the employee walks toward the site and
 * the distance readout should follow them rather than freeze at the first fix.
 *
 * Requires a secure context — browsers block geolocation over plain
 * http://LAN-IP, so testing on a phone needs HTTPS (a tunnel in dev).
 */
export function useGeolocation(enabled = true): GeolocationState {
  const [state, setState] = useState<GeolocationState>({
    position: null,
    error: null,
    loading: enabled,
  });

  useEffect(() => {
    if (!enabled) return;

    if (!('geolocation' in navigator)) {
      setState({ position: null, error: 'Location is not available on this device', loading: false });
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setState({
          position: {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
            timestamp: pos.timestamp,
          },
          error: null,
          loading: false,
        });
      },
      (err) => {
        const message =
          err.code === err.PERMISSION_DENIED
            ? 'Location permission denied. Enable it to check in.'
            : err.code === err.POSITION_UNAVAILABLE
              ? 'Location unavailable. Check that GPS is on.'
              : 'Timed out getting your location.';
        setState({ position: null, error: message, loading: false });
      },
      // High accuracy matters: the geofence can be as tight as 50m.
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [enabled]);

  return state;
}

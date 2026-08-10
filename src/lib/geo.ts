/**
 * Client-side distance maths.
 *
 * Mirrors backend/app/services/geofence.py so the employee sees the same number
 * the server will compute. This is for DISPLAY ONLY — doc §3.1 makes the server
 * verdict authoritative, because a tampered client can claim any position.
 */

const EARTH_RADIUS_M = 6_371_008.8;

/** Great-circle distance in metres. */
export function haversineMetres(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const p1 = toRad(lat1);
  const p2 = toRad(lat2);
  const dPhi = toRad(lat2 - lat1);
  const dLambda = toRad(lon2 - lon1);
  const a =
    Math.sin(dPhi / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dLambda / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a));
}

export interface GeofenceStatusResult {
  inside: boolean;
  distanceM: number;
}

/** A site with no radius configured has no fence, so nothing is outside it. */
export function checkGeofence(
  siteLat: number,
  siteLng: number,
  radiusM: number | null | undefined,
  deviceLat: number,
  deviceLng: number,
): GeofenceStatusResult {
  const distanceM = Math.round(haversineMetres(siteLat, siteLng, deviceLat, deviceLng) * 10) / 10;
  if (radiusM == null) return { inside: true, distanceM };
  return { inside: distanceM <= radiusM, distanceM };
}

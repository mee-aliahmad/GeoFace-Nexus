import { useEffect } from 'react';
import { MapContainer, TileLayer, Circle, CircleMarker, Tooltip, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

interface GeofenceMapProps {
  /** Site centre — the geofence origin. */
  latitude: number;
  longitude: number;
  /** Geofence radius in metres. Omit for no circle. */
  radius?: number;
  /** Optional live device position, drawn as a second marker. */
  device?: { latitude: number; longitude: number; accuracy?: number } | null;
  /** True when the device is inside the fence; colours the device marker. */
  inside?: boolean;
  label?: string;
  className?: string;
  /** Hide the site marker and circle to show only the device. Used when there
   *  is no shift to anchor to but the employee's own position is still worth
   *  showing. */
  showSite?: boolean;
}

/** Keeps the viewport centred and zoomed to fit the fence as inputs change. */
function Recentre({ lat, lng, radius }: { lat: number; lng: number; radius?: number }) {
  const map = useMap();
  useEffect(() => {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    map.setView([lat, lng], zoomForRadius(radius));
    // Leaflet measures its container on mount; inside a form that is still
    // laying out it can come up 0px and render grey tiles.
    map.invalidateSize();
  }, [lat, lng, radius, map]);
  return null;
}

function zoomForRadius(radius?: number): number {
  if (!radius) return 15;
  if (radius <= 75) return 17;
  if (radius <= 150) return 16;
  if (radius <= 300) return 15;
  return 14;
}

/**
 * OpenStreetMap tiles — no API key and no account, which matters for an app
 * that has to run from a sideloaded APK and an iOS PWA. Requires network; the
 * surrounding card still renders if tiles fail.
 */
export function GeofenceMap({
  latitude,
  longitude,
  radius,
  device,
  inside,
  label,
  className = '',
  showSite = true,
}: GeofenceMapProps) {
  const valid = Number.isFinite(latitude) && Number.isFinite(longitude)
    && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180
    && !(latitude === 0 && longitude === 0);

  if (!valid) {
    return (
      <div className={`flex items-center justify-center rounded-xl bg-muted text-center text-sm text-muted-foreground ${className}`}>
        {showSite
          ? 'Enter a latitude and longitude to preview the geofence'
          : 'Waiting for your location...'}
      </div>
    );
  }

  return (
    // `isolate` creates a stacking context so Leaflet stays inside this card.
    // Leaflet gives its panes z-index 400 and controls 800, which sit above the
    // bottom nav (z-40) and made the map paint over it.
    <div className={`isolate overflow-hidden rounded-xl ${className}`}>
      <MapContainer
        center={[latitude, longitude]}
        zoom={zoomForRadius(radius)}
        scrollWheelZoom={false}
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Recentre lat={latitude} lng={longitude} radius={radius} />

        {showSite && radius ? (
          <Circle
            center={[latitude, longitude]}
            radius={radius}
            pathOptions={{ color: '#1E3A8A', fillColor: '#1E3A8A', fillOpacity: 0.12, weight: 2 }}
          />
        ) : null}

        {/* CircleMarker rather than Marker: Leaflet's default icon is loaded
            from a relative asset path that breaks under Vite's bundling, and a
            vector marker sidesteps that entirely. */}
        {showSite && (
          <CircleMarker
            center={[latitude, longitude]}
            radius={7}
            pathOptions={{ color: '#ffffff', weight: 2, fillColor: '#1E3A8A', fillOpacity: 1 }}
          >
            {label ? <Tooltip permanent direction="top" offset={[0, -8]}>{label}</Tooltip> : null}
          </CircleMarker>
        )}

        {device ? (
          <>
            {device.accuracy ? (
              <Circle
                center={[device.latitude, device.longitude]}
                radius={device.accuracy}
                pathOptions={{ color: '#6B7280', weight: 1, fillOpacity: 0.08, dashArray: '4' }}
              />
            ) : null}
            <CircleMarker
              center={[device.latitude, device.longitude]}
              radius={7}
              pathOptions={{
                color: '#ffffff',
                weight: 2,
                // Without a site there is no fence to be inside of, so the
                // marker is neutral green rather than a pass/fail colour.
                fillColor: !showSite ? '#10B981' : inside ? '#10B981' : '#EF4444',
                fillOpacity: 1,
              }}
            >
              <Tooltip permanent direction="bottom" offset={[0, 8]}>
                {showSite ? 'You' : (label ?? 'You are here')}
              </Tooltip>
            </CircleMarker>
          </>
        ) : null}
      </MapContainer>
    </div>
  );
}

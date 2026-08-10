"""Geofence check — doc §8, "point-in-radius vs site lat/lng + radius".

Pure arithmetic, no ML and no network, so this is fully testable and is the
first gate the server applies on a check-in.
"""

import math
from dataclasses import dataclass

# Mean Earth radius (WGS-84), metres.
EARTH_RADIUS_M = 6_371_008.8


@dataclass(frozen=True)
class GeofenceResult:
    inside: bool
    distance_m: float
    radius_m: int | None


def haversine_m(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Great-circle distance in metres.

    Haversine rather than a planar approximation: it stays accurate near the
    poles and across the antimeridian, and the cost is irrelevant at this volume.
    """
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dlambda / 2) ** 2
    return 2 * EARTH_RADIUS_M * math.asin(math.sqrt(a))


def check_geofence(
    site_lat: float,
    site_lon: float,
    radius_m: int | None,
    device_lat: float,
    device_lon: float,
) -> GeofenceResult:
    """A site with no radius configured has no fence, so nothing is outside it."""
    distance = haversine_m(site_lat, site_lon, device_lat, device_lon)
    if radius_m is None:
        return GeofenceResult(inside=True, distance_m=round(distance, 1), radius_m=None)
    return GeofenceResult(
        inside=distance <= radius_m, distance_m=round(distance, 1), radius_m=radius_m
    )

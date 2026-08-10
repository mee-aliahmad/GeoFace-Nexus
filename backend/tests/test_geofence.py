"""Geofence maths — pure functions, no database or network."""

import pytest

from app.services.geofence import check_geofence, haversine_m

# City Bank HQ from the seed.
SITE_LAT, SITE_LNG, RADIUS = 31.5204, 74.3587, 100


def test_distance_to_self_is_zero():
    assert haversine_m(SITE_LAT, SITE_LNG, SITE_LAT, SITE_LNG) == pytest.approx(0, abs=0.01)


def test_known_distance_one_degree_latitude():
    # One degree of latitude is ~111.2 km anywhere on the globe.
    assert haversine_m(0, 0, 1, 0) == pytest.approx(111_195, rel=0.001)


@pytest.mark.parametrize(
    "label,lat,lng,expected_inside",
    [
        ("exact centre", SITE_LAT, SITE_LNG, True),
        ("~50m north", SITE_LAT + 0.00045, SITE_LNG, True),
        ("~200m north", SITE_LAT + 0.0018, SITE_LNG, False),
        ("different city", 24.8607, 67.0011, False),
    ],
)
def test_point_in_radius(label, lat, lng, expected_inside):
    result = check_geofence(SITE_LAT, SITE_LNG, RADIUS, lat, lng)
    assert result.inside is expected_inside, f"{label}: {result}"


def test_boundary_is_inclusive():
    """A point exactly on the radius counts as inside — the check is <=."""
    result = check_geofence(SITE_LAT, SITE_LNG, RADIUS, SITE_LAT, SITE_LNG)
    assert result.distance_m <= RADIUS and result.inside


def test_no_radius_means_no_fence():
    # A site with no radius configured cannot exclude anyone.
    assert check_geofence(SITE_LAT, SITE_LNG, None, 0, 0).inside is True


def test_distance_is_symmetric():
    there = haversine_m(31.5204, 74.3587, 24.8607, 67.0011)
    back = haversine_m(24.8607, 67.0011, 31.5204, 74.3587)
    assert there == pytest.approx(back)

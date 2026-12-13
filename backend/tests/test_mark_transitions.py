"""A mark has to be a legal next step.

`mark_type` is a client-supplied form field, so before these guards the app
decided unilaterally what to write. Live data showed both failure modes: a
check-out accepted after two FAILED check-ins, and a second check-in on top of
an open one.
"""

import datetime as dt

import pytest

from app.models.enums import MarkType
from app.services.attendance_state import rejection_reason

NOW = dt.datetime(2026, 8, 12, 9, 0, tzinfo=dt.timezone.utc)


class _Recorder:
    """Stands in for the database, returning a fixed last-verified mark."""

    def __init__(self, previous):
        self.previous = previous

    def scalar(self, _stmt):
        return self.previous


def _reason(previous, mark_type):
    return rejection_reason(_Recorder(previous), "emp", mark_type, NOW)


def test_checking_in_when_nothing_has_happened_is_allowed():
    assert _reason(None, MarkType.CHECK_IN) is None


def test_checking_in_twice_is_refused():
    """The second check-in would overwrite the day's real start time."""
    reason = _reason(MarkType.CHECK_IN, MarkType.CHECK_IN)
    assert reason and "already checked in" in reason.lower()


def test_checking_out_without_checking_in_is_refused():
    """Observed in live data: a verified check-out after two failed check-ins."""
    reason = _reason(None, MarkType.CHECK_OUT)
    assert reason and "not checked in" in reason.lower()


def test_checking_out_twice_is_refused():
    reason = _reason(MarkType.CHECK_OUT, MarkType.CHECK_OUT)
    assert reason and "already checked out" in reason.lower()


def test_checking_out_after_checking_in_is_allowed():
    assert _reason(MarkType.CHECK_IN, MarkType.CHECK_OUT) is None


def test_checking_in_again_after_checking_out_is_allowed():
    """A second shift the same day is legitimate."""
    assert _reason(MarkType.CHECK_OUT, MarkType.CHECK_IN) is None


# ─── Through the API ──────────────────────────────────────────────────
def _mark(client, headers, site_id, mark_type: str):
    from tests.liveness_helpers import burst_files, get_challenge, perform

    purpose = "check_out" if mark_type == "check-out" else "check_in"
    challenge = get_challenge(client, headers, purpose)
    return client.post(
        "/check-in",
        headers=headers,
        files=burst_files(perform(challenge["steps"], b"FACE-NEWHIRE")),
        data={
            "nonce": challenge["nonce"],
            "location": '{"lat": 31.5204, "lng": 74.3587}',
            "context": f'{{"siteId": "{site_id}"}}',
            "mark_type": mark_type,
        },
    )


def test_the_api_refuses_a_check_out_with_no_check_in(
    client, admin_headers, head_office_id
):
    """A fresh employee has no marks at all, so check-out must be refused —
    and refused before any attendance row is written."""
    from tests.test_enrolment import _new_employee

    _, headers = _new_employee(client, admin_headers)
    response = _mark(client, headers, head_office_id, "check-out")

    assert response.status_code == 409, response.text
    assert "not checked in" in response.json()["detail"].lower()


def test_a_refused_mark_writes_nothing(client, admin_headers, head_office_id):
    from tests.test_enrolment import _new_employee

    employee_id, headers = _new_employee(client, admin_headers)
    _mark(client, headers, head_office_id, "check-out")

    marks = client.get(
        f"/attendance/marks?employee_id={employee_id}", headers=admin_headers
    ).json()
    assert not [m for m in marks if m["employeeId"] == employee_id]


def test_a_failed_check_in_does_not_make_you_checked_in(
    client, admin_headers, head_office_id
):
    """The exact live sequence: a failed check-in must not unlock check-out.

    The employee has no face template, so the check-in fails verification while
    still recording the attempt.
    """
    from tests.test_enrolment import _new_employee

    _, headers = _new_employee(client, admin_headers)

    attempt = _mark(client, headers, head_office_id, "check-in")
    assert attempt.status_code == 200
    assert attempt.json()["status"] == "failed"

    # State is unchanged, so checking out is still illegal.
    response = _mark(client, headers, head_office_id, "check-out")
    assert response.status_code == 409
    assert "not checked in" in response.json()["detail"].lower()


@pytest.mark.parametrize("mark_type", ["check-in", "check-out"])
def test_marks_still_require_authentication(client, head_office_id, mark_type):
    from tests.liveness_helpers import burst_files, perform

    response = client.post(
        "/check-in",
        files=burst_files(perform(["turn_left", "look_up"])),
        data={
            "nonce": "x",
            "location": '{"lat": 31.5204, "lng": 74.3587}',
            "context": f'{{"siteId": "{head_office_id}"}}',
            "mark_type": mark_type,
        },
    )
    assert response.status_code == 401

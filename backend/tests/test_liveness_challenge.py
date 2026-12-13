"""Server-issued, server-verified challenge-response liveness.

Two layers:

* analyze_burst() directly, with the stub engine — every movement rule, under
  BOTH pose sources (each test runs once per POSE_SOURCE).
* the API — issuing, nonce rules, rate limiting, what gets recorded.

Stub frames carry a header that sets the pose; see tests/liveness_helpers.py.
"""

import datetime as dt
import itertools
import threading
import time

import pytest
from sqlalchemy import delete, select, update
from sqlalchemy.exc import IntegrityError

from app.core.config import get_settings
from app.db.session import SessionLocal
from app.models import Alert, Attendance
from app.models.attendance import LivenessChallenge, LivenessCheck
from app.models.user import EmployeeProfile
from app.services import liveness
from app.services.face import get_face_engine
from app.services.face.stub import StubFaceEngine, make_frame
from tests.liveness_helpers import (
    ALI,
    IMPOSTOR,
    MOVES,
    burst_files,
    frames_of,
    get_challenge,
    perform,
)

SITE_LAT, SITE_LNG = 31.5204, 74.3587


@pytest.fixture(params=["headpose", "landmarks"])
def source(request):
    """Run the test under each pose source."""
    settings = get_settings()
    previous = settings.POSE_SOURCE
    settings.POSE_SOURCE = request.param
    yield request.param
    settings.POSE_SOURCE = previous


@pytest.fixture
def engine():
    return StubFaceEngine(get_settings().FACE_MATCH_THRESHOLD)


@pytest.fixture
def template(engine):
    """EMP001's enrolled template, as the seed built it."""
    return engine.embed(b"FACE-EMP001-ANGLE-1")


def _run(engine, template, frames, steps):
    return liveness.analyze_burst(engine, frames, steps, template=template)


# ═══ Movement rules (analyze_burst, both sources) ══════════════════════
@pytest.mark.parametrize("steps", list(itertools.permutations(liveness.STEPS, 2)))
def test_every_direction_passes_when_performed(source, engine, template, steps):
    result = _run(engine, template, perform(steps), list(steps))
    assert result.passed, (result.failure_reason, result.trace)
    assert result.observed_sequence == list(steps)
    assert result.pose_source == source


def test_three_step_challenge_passes(source, engine, template):
    steps = ["look_down", "turn_right", "look_up"]
    assert _run(engine, template, perform(steps), steps).passed


def test_wrong_order_fails(source, engine, template):
    result = _run(engine, template, perform(["look_up", "turn_left"]), ["turn_left", "look_up"])
    assert result.failure_reason == liveness.WRONG_MOVEMENT
    assert result.observed_sequence == ["look_up", "turn_left"]
    assert result.expected_steps == ["turn_left", "look_up"]


def test_missing_step_fails(source, engine, template):
    result = _run(engine, template, perform(["turn_left"]), ["turn_left", "look_up"])
    assert result.failure_reason == liveness.WRONG_MOVEMENT
    assert result.observed_sequence == ["turn_left"]


def test_extra_direction_fails(source, engine, template):
    result = _run(
        engine, template, perform(["turn_left", "look_down", "look_up"]),
        ["turn_left", "look_up"],
    )
    assert result.failure_reason == liveness.WRONG_MOVEMENT
    assert result.observed_sequence == ["turn_left", "look_down", "look_up"]


def test_a_single_frame_direction_does_not_count(source, engine, template):
    """A one-frame blip — noise, or a quick flick — is not a held movement."""
    result = _run(engine, template, perform(["turn_left", "look_up"], hold=1),
                  ["turn_left", "look_up"])
    assert result.failure_reason == liveness.MOVEMENT_NOT_HELD
    assert not result.passed


def test_diagonal_frames_are_ignored_not_counted(source, engine, template):
    """Frames turned AND tilted are ambiguous: between the two real movements
    they change nothing, and on their own they satisfy nothing."""
    steps = ["turn_left", "look_up"]
    diagonal = frames_of(ALI, 4, 500, h=30, v=25)
    frames = perform(steps[:1]) + diagonal + perform(steps[1:], lead=3)
    result = _run(engine, template, frames, steps)
    assert result.passed, result.failure_reason
    assert any(f["label"] == liveness.AMBIGUOUS for f in result.trace)

    only_diagonal = perform([], lead=10) + frames_of(ALI, 10, 600, h=30, v=25)
    result = _run(engine, template, only_diagonal, steps)
    assert result.failure_reason == liveness.WRONG_MOVEMENT
    assert result.observed_sequence == []


def test_no_frontal_start_fails(source, engine, template):
    steps = ["turn_left", "look_up"]
    result = _run(engine, template, perform(steps, lead=0) + perform([], lead=6), steps)
    assert result.failure_reason == liveness.NO_FRONTAL_START


def test_a_single_frontal_frame_is_not_a_frontal_start(source, engine, template):
    steps = ["turn_left", "look_up"]
    frames = perform(steps, lead=1)
    frames += perform([], lead=10)  # keep the frame count up
    assert _run(engine, template, frames, steps).failure_reason == liveness.NO_FRONTAL_START


def test_multiple_faces_fails(source, engine, template):
    steps = ["turn_left", "look_up"]
    frames = perform(steps)
    frames[14] = make_frame(ALI + b"x", n=2, **MOVES["turn_left"])
    assert _run(engine, template, frames, steps).failure_reason == liveness.MULTIPLE_FACES


def test_a_low_confidence_face_counts_as_no_face(source, engine, template):
    steps = ["turn_left", "look_up"]
    frames = perform(steps)
    frames[3] = make_frame(ALI + b"x", c=0.2)
    assert _run(engine, template, frames, steps).failure_reason == liveness.NO_FACE


def test_identity_switch_mid_sequence_fails(source, engine, template):
    """Someone else takes over for the second half, back at a frontal pose."""
    steps = ["turn_left", "look_up"]
    frames = perform(steps[:1], ALI) + perform(steps[1:], IMPOSTOR, lead=3)
    result = _run(engine, template, frames, steps)
    assert result.failure_reason == liveness.IDENTITY_MISMATCH


def test_face_swap_at_extreme_pose_breaks_continuity(source, engine, template):
    """Extreme-pose frames are not identity-matched, so a swap there is caught
    by continuity instead: the face jumps instead of moving smoothly."""
    steps = ["turn_left", "look_up"]
    frames = perform(steps)
    frames[13] = make_frame(IMPOSTOR, x=400, **MOVES["turn_left"])
    assert _run(engine, template, frames, steps).failure_reason == liveness.FACE_DISCONTINUITY


def test_impostor_doing_the_challenge_fails(source, engine, template):
    steps = ["turn_right", "look_down"]
    result = _run(engine, template, perform(steps, IMPOSTOR), steps)
    assert result.failure_reason == liveness.IDENTITY_MISMATCH
    assert result.match_score > get_settings().FACE_MATCH_THRESHOLD


def test_spoof_fails(source, engine, template):
    steps = ["turn_right", "look_down"]
    result = _run(engine, template, perform(steps, base={"s": 0}), steps)
    assert result.failure_reason == liveness.SPOOF_DETECTED


def test_too_few_frames_fails(source, engine, template):
    result = _run(engine, template, perform([], lead=5), ["turn_left", "look_up"])
    assert result.failure_reason == liveness.TOO_FEW_FRAMES


def test_landmark_pitch_uses_the_users_own_baseline(engine, template):
    """Someone whose neutral nose sits unusually low still passes: look_up and
    look_down are measured from their own frontal frames, not a population
    average. Measured absolutely, their neutral pose would already read as a
    large pitch deviation."""
    settings = get_settings()
    previous = settings.POSE_SOURCE
    settings.POSE_SOURCE = "landmarks"
    try:
        offset = 0.30  # far beyond PITCH_DELTA_THRESHOLD (0.12)
        steps = ["look_up", "look_down"]
        result = _run(engine, template, perform(steps, base={"o": offset}), steps)
        assert result.passed, (result.failure_reason, result.trace)
        lead = [f for f in result.trace if f["i"] < 10]
        assert all(f["label"] == liveness.FRONTAL for f in lead)
        assert all(abs(f["rawPitch"] - (0.45 + offset)) < 1e-6 for f in lead)
    finally:
        settings.POSE_SOURCE = previous


def test_pose_stride_samples_every_nth_frame_and_still_holds(source, engine, template):
    settings = get_settings()
    previous = settings.POSE_FRAME_STRIDE
    settings.POSE_FRAME_STRIDE = 2
    try:
        steps = ["turn_left", "look_up"]
        result = _run(engine, template, perform(steps), steps)
        assert result.passed, result.failure_reason
        assert {f["i"] % 2 for f in result.trace} == {0}

        # A movement held for only one sampled frame is still not held.
        brief = perform(steps, hold=2)
        result = _run(engine, template, brief, steps)
        assert not result.passed
    finally:
        settings.POSE_FRAME_STRIDE = previous


def test_hold_samples_account_for_the_stride():
    # k samples every `stride` frames span (k-1)*stride + 1 raw frames.
    assert liveness.samples_for_frames(2, 1) == 2
    assert liveness.samples_for_frames(2, 2) == 2
    assert liveness.samples_for_frames(4, 3) == 2
    assert liveness.samples_for_frames(5, 2) == 3
    assert liveness.samples_for_frames(1, 4) == 1


def test_burst_reports_per_stage_timings(source, engine, template):
    steps = ["turn_left", "look_up"]
    result = _run(engine, template, perform(steps), steps)
    assert set(result.timings_ms) == {"decode", "detect", "pose", "embed", "antispoof", "total"}


def test_stub_header_is_inert_unless_the_stub_engine_is_selected(engine):
    """The pose header is a test fixture. Under any other FACE_ENGINE setting
    it must change nothing — the frame is just opaque bytes."""
    settings = get_settings()
    previous = settings.FACE_ENGINE
    frame = make_frame(ALI, h=35, n=3, s=0)
    try:
        settings.FACE_ENGINE = "uniface"
        image = engine.decode(frame)
        assert image.meta == {}
        assert len(engine.detect(image)) == 1
        assert engine.antispoof(frame).is_real
    finally:
        settings.FACE_ENGINE = previous
    assert engine.decode(frame).meta["n"] == 3


def test_the_api_runs_on_the_stub_engine():
    assert get_face_engine().name == "stub"


# ═══ Issuing challenges (API) ══════════════════════════════════════════
def test_a_challenge_has_distinct_allowed_steps(client, employee_headers):
    seen = set()
    for _ in range(8):
        body = get_challenge(client, employee_headers, "check_in")
        steps = body["steps"]
        assert len(steps) == get_settings().CHALLENGE_STEP_COUNT == 2
        assert len(set(steps)) == len(steps)
        assert set(steps) <= set(liveness.STEPS)
        assert len(body["nonce"]) >= 32
        seen.add(tuple(steps))
    # Random: eight draws from 12 orderings are vanishingly unlikely to agree.
    assert len(seen) > 1


def test_step_count_three_is_honoured(client, employee_headers):
    settings = get_settings()
    settings.CHALLENGE_STEP_COUNT = 3
    try:
        steps = get_challenge(client, employee_headers, "check_in")["steps"]
        assert len(steps) == 3 and len(set(steps)) == 3
    finally:
        settings.CHALLENGE_STEP_COUNT = 2


def test_a_challenge_expires_after_its_ttl(client, employee_headers):
    before = dt.datetime.now(dt.timezone.utc)
    body = get_challenge(client, employee_headers, "check_in")
    expires = dt.datetime.fromisoformat(body["expiresAt"].replace("Z", "+00:00"))
    ttl = get_settings().CHALLENGE_TTL_SECONDS
    assert before + dt.timedelta(seconds=ttl - 5) < expires
    assert expires < before + dt.timedelta(seconds=ttl + 5)


def test_requesting_again_supersedes_the_previous_challenge(client, employee_headers):
    first = get_challenge(client, employee_headers, "check_in")
    get_challenge(client, employee_headers, "check_in")
    with SessionLocal() as db:
        row = db.scalar(select(LivenessChallenge).where(
            LivenessChallenge.nonce == first["nonce"]))
        assert row.expires_at <= dt.datetime.now(dt.timezone.utc)
        assert row.used_at is None


def test_challenges_are_rate_limited(client, employee_headers):
    settings = get_settings()
    settings.CHALLENGE_MIN_INTERVAL_SECONDS = 3
    try:
        # Make sure the previous request is far enough in the past.
        time.sleep(3.1)
        assert client.post("/verification/challenge", headers=employee_headers,
                           json={"purpose": "check_in"}).status_code == 201
        second = client.post("/verification/challenge", headers=employee_headers,
                             json={"purpose": "check_in"})
        assert second.status_code == 429
        assert 1 <= int(second.headers["retry-after"]) <= 3
    finally:
        settings.CHALLENGE_MIN_INTERVAL_SECONDS = 0


def test_admins_may_only_request_enrolment_challenges(client, admin_headers):
    response = client.post("/verification/challenge", headers=admin_headers,
                           json={"purpose": "check_in"})
    assert response.status_code == 403
    response = client.post("/verification/challenge", headers=admin_headers,
                           json={"purpose": "enrolment"})
    assert response.status_code == 403  # needs an employeeId


def test_an_alert_challenge_needs_an_alert(client, employee_headers):
    response = client.post("/verification/challenge", headers=employee_headers,
                           json={"purpose": "alert_response"})
    assert response.status_code == 422


def test_unknown_purpose_is_rejected(client, employee_headers):
    response = client.post("/verification/challenge", headers=employee_headers,
                           json={"purpose": "teleport"})
    assert response.status_code == 422


def test_issuing_requires_authentication(client):
    assert client.post("/verification/challenge",
                       json={"purpose": "check_in"}).status_code == 401


# ═══ Nonces (API) ══════════════════════════════════════════════════════
@pytest.fixture
def purge_marks():
    with SessionLocal() as db:
        before = set(db.scalars(select(Attendance.attendance_id)))
        alerts = set(db.scalars(select(Alert.alert_id)))
    yield
    with SessionLocal() as db:
        new = set(db.scalars(select(Attendance.attendance_id))) - before
        if new:
            db.execute(delete(Attendance).where(Attendance.attendance_id.in_(new)))
        new_alerts = set(db.scalars(select(Alert.alert_id))) - alerts
        if new_alerts:
            db.execute(delete(Alert).where(Alert.alert_id.in_(new_alerts)))
        db.commit()


def _post_check_in(client, headers, site_id, nonce, frames, mark_type="check-in"):
    return client.post(
        "/check-in", headers=headers, files=burst_files(frames),
        data={
            "nonce": nonce,
            "location": f'{{"lat":{SITE_LAT},"lng":{SITE_LNG},"accuracy":8}}',
            "context": f'{{"siteId":"{site_id}"}}',
            "mark_type": mark_type,
        },
    )


def test_check_in_passes_under_each_pose_source(
    source, client, employee_headers, head_office_id, purge_marks
):
    challenge = get_challenge(client, employee_headers, "check_in")
    body = _post_check_in(client, employee_headers, head_office_id, challenge["nonce"],
                          perform(challenge["steps"])).json()
    assert body["status"] == "verified", body
    assert body["failureReason"] is None


def test_a_nonce_cannot_be_reused(client, employee_headers, head_office_id, purge_marks):
    challenge = get_challenge(client, employee_headers, "check_in")
    # First use fails (impostor), so the employee is still not checked in...
    first = _post_check_in(client, employee_headers, head_office_id, challenge["nonce"],
                           perform(challenge["steps"], IMPOSTOR)).json()
    assert first["failureReason"] == "identity_mismatch"
    # ...and a perfect second attempt on the same nonce is still refused.
    second = _post_check_in(client, employee_headers, head_office_id, challenge["nonce"],
                            perform(challenge["steps"])).json()
    assert second["status"] == "failed"
    assert second["failureReason"] == "challenge_reused"


def test_another_users_nonce_is_rejected_and_left_unused(
    client, admin_headers, employee_headers, head_office_id, purge_marks
):
    from tests.test_enrolment import _new_employee

    challenge = get_challenge(client, employee_headers, "check_in")
    _, stranger = _new_employee(client, admin_headers)
    body = _post_check_in(client, stranger, head_office_id, challenge["nonce"],
                          perform(challenge["steps"])).json()
    assert body["failureReason"] == "challenge_invalid"

    # The owner can still use it: an invalid attempt does not burn the nonce.
    body = _post_check_in(client, employee_headers, head_office_id, challenge["nonce"],
                          perform(challenge["steps"])).json()
    assert body["status"] == "verified", body


def test_a_nonce_for_another_purpose_is_rejected(
    client, employee_headers, head_office_id, purge_marks
):
    challenge = get_challenge(client, employee_headers, "check_out")
    body = _post_check_in(client, employee_headers, head_office_id, challenge["nonce"],
                          perform(challenge["steps"])).json()
    assert body["failureReason"] == "challenge_invalid"


def test_an_expired_nonce_is_rejected(client, employee_headers, head_office_id, purge_marks):
    challenge = get_challenge(client, employee_headers, "check_in")
    with SessionLocal() as db:
        db.execute(update(LivenessChallenge)
                   .where(LivenessChallenge.nonce == challenge["nonce"])
                   .values(expires_at=dt.datetime.now(dt.timezone.utc) - dt.timedelta(seconds=1)))
        db.commit()
    body = _post_check_in(client, employee_headers, head_office_id, challenge["nonce"],
                          perform(challenge["steps"])).json()
    assert body["failureReason"] == "challenge_expired"


def test_a_superseded_nonce_reads_as_expired(
    client, employee_headers, head_office_id, purge_marks
):
    old = get_challenge(client, employee_headers, "check_in")
    get_challenge(client, employee_headers, "check_in")
    body = _post_check_in(client, employee_headers, head_office_id, old["nonce"],
                          perform(old["steps"])).json()
    assert body["failureReason"] == "challenge_expired"


def test_concurrent_double_submit_only_one_wins(client, employee_headers):
    """Two requests racing with the same nonce: exactly one claims it.

    Run against the service directly, from two threads with their own database
    sessions, released together by a barrier.
    """
    challenge = get_challenge(client, employee_headers, "check_in")
    with SessionLocal() as db:
        user_id = db.scalar(select(EmployeeProfile.employee_id).where(
            EmployeeProfile.employee_code == "EMP001"))

    barrier = threading.Barrier(2)
    results = []

    def attempt():
        with SessionLocal() as db:
            barrier.wait()
            row, reason = liveness.consume_challenge(
                db, nonce=challenge["nonce"], user_id=user_id, purpose="check_in")
            # Hold the row lock briefly so the race is real, then commit.
            time.sleep(0.2)
            db.commit()
            results.append(reason)

    threads = [threading.Thread(target=attempt) for _ in range(2)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert sorted(results, key=str) == sorted([None, "challenge_reused"], key=str)


# ═══ What gets recorded ════════════════════════════════════════════════
def test_a_failed_attempt_records_its_pose_trace(
    client, employee_headers, admin_headers, head_office_id, purge_marks
):
    challenge = get_challenge(client, employee_headers, "check_in")
    wrong = list(reversed(challenge["steps"]))
    body = _post_check_in(client, employee_headers, head_office_id, challenge["nonce"],
                          perform(wrong)).json()
    assert body["failureReason"] == "wrong_movement"
    assert body["expectedSteps"] == challenge["steps"]
    assert body["observedSequence"] == wrong

    with SessionLocal() as db:
        from app.models.attendance import FaceVerification

        check = db.scalar(
            select(LivenessCheck)
            .join(FaceVerification,
                  FaceVerification.verification_id == LivenessCheck.verification_id)
            .where(FaceVerification.attendance_id == body["attendanceId"])
        )
        assert check is not None
        assert check.failure_reason == "wrong_movement"
        assert check.challenge_steps == challenge["steps"]
        assert check.observed_sequence == wrong
        assert check.pose_source == get_settings().POSE_SOURCE
        assert check.frames_received == len(perform(wrong))
        assert check.pose_trace and {"i", "yaw", "pitch", "label"} <= set(check.pose_trace[0])
        assert check.liveness_result is False

    entries = client.get("/audit-log", headers=admin_headers).json()
    assert any(e.get("action") == "liveness-failed"
               and "wrong_movement" in (e.get("details") or "") for e in entries)


def test_an_alert_response_records_a_trace_on_its_own_row(
    client, admin_headers, employee_headers, head_office_id, purge_marks
):
    me = client.get("/auth/me", headers=employee_headers).json()
    now = dt.datetime.now(dt.timezone.utc)
    alert_id = client.post("/alerts", headers=admin_headers, json={
        "employeeId": me["id"], "siteId": head_office_id, "message": "Verify",
        "scheduledTime": now.isoformat(),
        "responseDeadline": (now + dt.timedelta(minutes=10)).isoformat(),
    }).json()["id"]

    challenge = get_challenge(client, employee_headers, "alert_response", alertId=alert_id)
    body = client.post(
        f"/alerts/{alert_id}/respond", headers=employee_headers,
        files=burst_files(perform(challenge["steps"])),
        data={"nonce": challenge["nonce"],
              "location": f'{{"lat":{SITE_LAT},"lng":{SITE_LNG},"accuracy":8}}'},
    ).json()
    assert body["status"] == "verified", body

    with SessionLocal() as db:
        from app.models.operations import AlertResponse

        check = db.scalar(
            select(LivenessCheck)
            .join(AlertResponse, AlertResponse.response_id == LivenessCheck.alert_response_id)
            .where(AlertResponse.alert_id == alert_id)
        )
        assert check is not None and check.verification_id is None
        assert check.liveness_result is True
        assert check.observed_sequence == challenge["steps"]


def test_an_alert_nonce_is_bound_to_its_alert(
    client, admin_headers, employee_headers, head_office_id, purge_marks
):
    me = client.get("/auth/me", headers=employee_headers).json()
    now = dt.datetime.now(dt.timezone.utc)
    ids = [client.post("/alerts", headers=admin_headers, json={
        "employeeId": me["id"], "siteId": head_office_id, "message": "Verify",
        "scheduledTime": now.isoformat(),
        "responseDeadline": (now + dt.timedelta(minutes=10)).isoformat(),
    }).json()["id"] for _ in range(2)]

    challenge = get_challenge(client, employee_headers, "alert_response", alertId=ids[0])
    body = client.post(
        f"/alerts/{ids[1]}/respond", headers=employee_headers,
        files=burst_files(perform(challenge["steps"])),
        data={"nonce": challenge["nonce"],
              "location": f'{{"lat":{SITE_LAT},"lng":{SITE_LNG},"accuracy":8}}'},
    ).json()
    assert body["failureReason"] == "challenge_invalid"


def test_too_many_frames_is_a_malformed_request(client, employee_headers, head_office_id):
    challenge = get_challenge(client, employee_headers, "check_in")
    frames = perform([], lead=get_settings().CHALLENGE_MAX_FRAMES + 1)
    response = _post_check_in(client, employee_headers, head_office_id,
                              challenge["nonce"], frames)
    assert response.status_code == 422


def test_a_non_jpeg_frame_is_a_malformed_request(client, employee_headers, head_office_id):
    challenge = get_challenge(client, employee_headers, "check_in")
    frames = perform(challenge["steps"])
    frames[5] = b"\x89PNG\r\n\x1a\nnot a jpeg"
    response = _post_check_in(client, employee_headers, head_office_id,
                              challenge["nonce"], frames)
    assert response.status_code == 422
    assert "JPEG" in response.json()["detail"]


def test_an_oversized_frame_is_a_malformed_request(client, employee_headers, head_office_id):
    challenge = get_challenge(client, employee_headers, "check_in")
    frames = perform(challenge["steps"])
    frames[5] = make_frame(ALI + b"x" * (get_settings().CHALLENGE_MAX_FRAME_BYTES + 10))
    response = _post_check_in(client, employee_headers, head_office_id,
                              challenge["nonce"], frames)
    assert response.status_code == 422


def test_liveness_check_must_have_exactly_one_parent():
    """Enforced by the database, not just by the code that writes rows."""
    with SessionLocal() as db:
        db.add(LivenessCheck(blink_detected=False, movement_detected=False,
                             liveness_result=False))
        with pytest.raises(IntegrityError):
            db.flush()
        db.rollback()

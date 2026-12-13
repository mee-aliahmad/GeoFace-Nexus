/**
 * Server-issued liveness challenges — the client half.
 *
 * The server picks random head movements and binds them to a one-time nonce
 * (POST /verification/challenge). The phone shows the movements, records a
 * burst of frames while the person follows them, and uploads nonce + frames.
 * The SERVER decides whether the movements happened; nothing here is trusted.
 *
 * Mirrors backend/app/services/liveness.py and backend/app/schemas/liveness.py.
 */

import { api, type ApiResult } from '@/lib/api';

export type ChallengeStep = 'turn_left' | 'turn_right' | 'look_up' | 'look_down';
export type ChallengePurpose = 'check_in' | 'check_out' | 'alert_response' | 'enrolment';

export interface Challenge {
  nonce: string;
  steps: ChallengeStep[];
  expiresAt: string;
  /** Local clock time the challenge arrived — the expiry check uses this, not
   *  the server's expiresAt, so a wrong phone clock cannot break it. */
  receivedAt: number;
}

/** Must match the server's CHALLENGE_* settings (backend/.env). */
export const CHALLENGE_TTL_MS = 60_000;
export const CHALLENGE_MAX_FRAMES = 50;
/** Leave this much of the TTL for the upload itself. */
const EXPIRY_MARGIN_MS = 5_000;

/** Instructions, from the USER's point of view (their left is their left). */
export const STEP_TEXT: Record<ChallengeStep, string> = {
  turn_left: 'Turn your head LEFT',
  turn_right: 'Turn your head RIGHT',
  look_up: 'Look UP',
  look_down: 'Look DOWN',
};

/** Human messages for the server's machine-readable failure reasons. */
export const FAILURE_MESSAGES: Record<string, string> = {
  challenge_expired: 'The verification took too long and expired. Please try again.',
  challenge_reused: 'This verification attempt was already used. Please start again.',
  challenge_invalid: 'This verification attempt is no longer valid. Please start again.',
  too_few_frames: 'Not enough of the capture reached the server. Keep the app open and hold the phone steady.',
  unreadable_frame: 'Part of the capture could not be read. Please try again.',
  no_face: 'We lost sight of your face. Keep your whole face inside the frame the whole time.',
  multiple_faces: 'More than one face was visible. Make sure you are alone in the frame.',
  face_discontinuity: 'Your face left the frame or was blocked. Keep it in view the whole time.',
  no_frontal_start: 'Look straight at the camera first, before the first movement.',
  wrong_movement: "The head movements didn't match the instructions.",
  movement_not_held: 'A movement was too quick. Hold each position until the next instruction.',
  identity_mismatch: "Your face didn't match your enrolled profile.",
  spoof_detected: "We couldn't confirm a live person. Use your real face in good light — not a photo or a screen.",
  pose_unavailable: "Your head position couldn't be measured. Improve the lighting and try again.",
  outside_geofence: 'You are outside the assigned site.',
  clock_skew: "Your phone's clock is wrong. Turn on automatic date and time, then try again.",
  no_template: 'No enrolled face is on file for you. Ask an administrator.',
};

export function failureMessage(reason: string | null | undefined, fallback?: string): string {
  if (reason && FAILURE_MESSAGES[reason]) return FAILURE_MESSAGES[reason];
  return fallback || 'Verification failed. Please try again.';
}

export async function requestChallenge(
  purpose: ChallengePurpose,
  opts: { alertId?: string; employeeId?: string } = {},
): Promise<ApiResult<Challenge>> {
  const result = await api.post<Omit<Challenge, 'receivedAt'>>('/verification/challenge', {
    purpose,
    ...(opts.alertId ? { alertId: opts.alertId } : {}),
    ...(opts.employeeId ? { employeeId: opts.employeeId } : {}),
  });
  if (!result.success || !result.data) return { ...result, data: undefined };
  return { success: true, data: { ...result.data, receivedAt: Date.now() } };
}

/** True while there is still time to upload a burst for this challenge. */
export function challengeStillValid(challenge: Challenge, now = Date.now()): boolean {
  return now < challenge.receivedAt + CHALLENGE_TTL_MS - EXPIRY_MARGIN_MS;
}

// ─── The capture script ──────────────────────────────────────────────
export type SegmentKind = 'frontal' | 'centre' | ChallengeStep;

export interface Segment {
  kind: SegmentKind;
  ms: number;
}

const FRONTAL_MS = 1000;
const STEP_MS = 1500;
const CENTRE_MS = 500;
const TARGET_FPS = 10;

/** ~1 s frontal, then each step for ~1.5 s with a ~0.5 s return to centre between. */
export function buildTimeline(steps: ChallengeStep[]): Segment[] {
  const out: Segment[] = [{ kind: 'frontal', ms: FRONTAL_MS }];
  steps.forEach((step, i) => {
    out.push({ kind: step, ms: STEP_MS });
    if (i < steps.length - 1) out.push({ kind: 'centre', ms: CENTRE_MS });
  });
  return out;
}

/**
 * Milliseconds between frames: 10 fps when the burst fits under the server's
 * frame limit, slower when it would not. The default 2-step challenge (4.5 s)
 * fits at 10 fps (45 frames); a 3-step one (6.5 s) drops to ~7.5 fps.
 */
export function frameIntervalMs(timeline: Segment[]): number {
  const total = timeline.reduce((sum, s) => sum + s.ms, 0);
  // Two frames of headroom under the limit for timer jitter.
  const budget = CHALLENGE_MAX_FRAMES - 2;
  return Math.max(1000 / TARGET_FPS, Math.ceil(total / budget));
}

/**
 * Run the capture script, calling `onSegment` as each instruction starts.
 * Resolves with the frames in capture order. Aborts cleanly via `signal`.
 */
export async function captureBurst(
  steps: ChallengeStep[],
  grab: () => Promise<Blob | null>,
  onSegment: (segment: Segment, index: number, progress: number) => void,
  signal?: AbortSignal,
): Promise<Blob[]> {
  const timeline = buildTimeline(steps);
  const interval = frameIntervalMs(timeline);
  const total = timeline.reduce((sum, s) => sum + s.ms, 0);
  const frames: Blob[] = [];
  const start = performance.now();
  let segmentIndex = -1;
  let nextShot = start;

  for (;;) {
    if (signal?.aborted) throw new DOMException('Capture aborted', 'AbortError');
    const elapsed = performance.now() - start;
    if (elapsed >= total || frames.length >= CHALLENGE_MAX_FRAMES) break;

    let acc = 0;
    let idx = 0;
    while (idx < timeline.length - 1 && elapsed >= acc + timeline[idx].ms) {
      acc += timeline[idx].ms;
      idx += 1;
    }
    if (idx !== segmentIndex) {
      segmentIndex = idx;
      onSegment(timeline[idx], idx, elapsed / total);
    }

    const frame = await grab();
    if (frame) frames.push(frame);
    nextShot += interval;
    const wait = nextShot - performance.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  }
  onSegment({ kind: 'centre', ms: 0 }, timeline.length, 1);
  return frames;
}

export function appendBurst(form: FormData, challenge: Challenge, frames: Blob[]): void {
  form.append('nonce', challenge.nonce);
  frames.forEach((frame, i) => form.append('frames', frame, `f${i}.jpg`));
}

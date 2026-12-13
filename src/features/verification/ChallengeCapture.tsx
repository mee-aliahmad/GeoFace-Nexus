import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ScanFace, type LucideIcon } from 'lucide-react';
import {
  captureBurst,
  challengeStillValid,
  requestChallenge,
  STEP_TEXT,
  type Challenge,
  type ChallengePurpose,
  type ChallengeStep,
  type Segment,
} from './challenge';

const STEP_ICON: Record<ChallengeStep, LucideIcon> = {
  turn_left: ArrowLeft,
  turn_right: ArrowRight,
  look_up: ArrowUp,
  look_down: ArrowDown,
};

/** Seconds the steps are shown before capture starts, so they can be read. */
const COUNTDOWN_S = 3;

export type CapturePhase = 'idle' | 'requesting' | 'countdown' | 'capturing' | 'error';

export interface CapturedBurst {
  challenge: Challenge;
  frames: Blob[];
}

interface Options {
  purpose: ChallengePurpose;
  alertId?: string;
  employeeId?: string;
  grab: () => Promise<Blob | null>;
}

/**
 * Request a challenge, show it, record the burst.
 *
 * `run()` resolves with the challenge and its frames, ready to upload, or null
 * on failure (with `error` set). If the challenge would expire before the
 * upload could land, it fetches a fresh one and restarts from the top rather
 * than sending a burst the server will refuse.
 */
export function useChallengeCapture({ purpose, alertId, employeeId, grab }: Options) {
  const [phase, setPhase] = useState<CapturePhase>('idle');
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [segment, setSegment] = useState<Segment | null>(null);
  const [progress, setProgress] = useState(0);
  const [countdown, setCountdown] = useState(COUNTDOWN_S);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Stop capturing if the screen goes away mid-burst.
  useEffect(() => () => abortRef.current?.abort(), []);

  const run = useCallback(async (): Promise<CapturedBurst | null> => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setError(null);

    for (let attempt = 0; attempt < 2; attempt += 1) {
      setPhase('requesting');
      setSegment(null);
      setProgress(0);
      const issued = await requestChallenge(purpose, { alertId, employeeId });
      if (controller.signal.aborted) return null;
      if (!issued.success || !issued.data) {
        setError(issued.error ?? 'Could not start verification.');
        setPhase('error');
        return null;
      }
      const current = issued.data;
      setChallenge(current);

      setPhase('countdown');
      for (let s = COUNTDOWN_S; s > 0; s -= 1) {
        setCountdown(s);
        await new Promise((resolve) => setTimeout(resolve, 1000));
        if (controller.signal.aborted) return null;
      }

      setPhase('capturing');
      let frames: Blob[];
      try {
        frames = await captureBurst(
          current.steps,
          grab,
          (seg, _i, p) => { setSegment(seg); setProgress(p); },
          controller.signal,
        );
      } catch {
        return null; // aborted
      }

      if (challengeStillValid(current)) {
        return { challenge: current, frames };
      }
      // Too slow (backgrounded tab, frozen camera...). Start again cleanly
      // with a new challenge rather than upload one that has expired.
    }
    setError('The verification took too long. Please try again.');
    setPhase('error');
    return null;
  }, [purpose, alertId, employeeId, grab]);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setPhase('idle');
    setChallenge(null);
    setSegment(null);
    setProgress(0);
    setError(null);
  }, []);

  return { phase, challenge, segment, progress, countdown, error, run, reset };
}

/** The ordered list of movements, with the current one highlighted. */
export function ChallengeSteps({
  steps,
  current,
  tone = 'light',
}: {
  steps: ChallengeStep[];
  current?: Segment | null;
  tone?: 'light' | 'dark';
}) {
  return (
    <ol className="space-y-2">
      {steps.map((step, i) => {
        const Icon = STEP_ICON[step];
        const active = current?.kind === step;
        return (
          <li
            key={step}
            className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition-colors ${
              active
                ? 'bg-primary text-primary-foreground'
                : tone === 'dark' ? 'bg-white/10 text-white' : 'bg-muted text-foreground'
            }`}
          >
            <span className="w-6 text-center opacity-70">{i + 1}</span>
            <Icon className="w-5 h-5" aria-hidden />
            <span>{STEP_TEXT[step]}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** Big on-camera instruction for the current part of the capture script. */
export function ChallengeOverlay({
  phase,
  segment,
  progress,
  countdown,
}: {
  phase: CapturePhase;
  segment: Segment | null;
  progress: number;
  countdown: number;
}) {
  if (phase !== 'countdown' && phase !== 'capturing') return null;

  let Icon: LucideIcon = ScanFace;
  let text = 'Look straight at the camera';
  if (phase === 'countdown') {
    text = `Look straight at the camera — starting in ${countdown}`;
  } else if (segment && segment.kind !== 'frontal' && segment.kind !== 'centre') {
    Icon = STEP_ICON[segment.kind];
    text = STEP_TEXT[segment.kind];
  } else if (segment?.kind === 'centre') {
    text = 'Back to the centre';
  }

  return (
    <div className="absolute inset-x-3 top-3 rounded-xl bg-black/65 backdrop-blur-sm p-3 text-white">
      <div className="flex items-center gap-3">
        <Icon className="w-8 h-8 flex-shrink-0" aria-hidden />
        <span className="text-base font-bold leading-tight">{text}</span>
      </div>
      {phase === 'capturing' && (
        <div className="mt-2 h-1.5 rounded-full bg-white/20 overflow-hidden">
          <div
            className="h-full bg-secondary transition-[width] duration-150"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
      )}
    </div>
  );
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, CheckCircle, User, ArrowRight, AlertCircle, RefreshCw } from 'lucide-react';
import { useCamera } from '@/hooks/useCamera';
import { useAuthStore } from '@/store/authStore';
import { api } from '@/lib/api';
import {
  ChallengeOverlay,
  ChallengeSteps,
  useChallengeCapture,
} from '@/features/verification/ChallengeCapture';
import {
  appendBurst,
  failureMessage,
  STEP_TEXT,
  type ChallengeStep,
} from '@/features/verification/challenge';

type Step = 'choose' | 'camera' | 'saving' | 'done';

/** The structured 422 body /enroll returns when the burst fails a check. */
interface EnrolFailure {
  failureReason?: string;
  message?: string;
  expectedSteps?: string[] | null;
  observedSequence?: string[] | null;
}

interface ShownError {
  message: string;
  expected?: string[] | null;
  observed?: string[] | null;
}

function stepText(step: string): string {
  return STEP_TEXT[step as ChallengeStep] ?? step;
}

/**
 * First-login face enrolment.
 *
 * Camera only — there is deliberately no "upload from gallery". The enrolled
 * face is the template every later check-in is matched against, so it has to
 * be taken live: a gallery image could be a photograph of anyone.
 *
 * Enrolment uses the same server-issued challenge as a check-in: the server
 * picks head movements, the phone records a burst while the employee follows
 * them, and POST /enroll verifies the movements, continuity and anti-spoof
 * before building the template from the burst. The server rejects a second
 * enrolment from an employee, so this screen is genuinely one-time.
 */
export default function ProfilePictureSetupScreen() {
  const navigate = useNavigate();
  const refreshUser = useAuthStore((s) => s.restore);

  const [step, setStep] = useState<Step>('choose');
  const [error, setError] = useState<ShownError | null>(null);
  const started = useRef(false);

  // The stream only runs on the camera step, so the indicator light is not on
  // while the employee reads the guidelines.
  const { videoRef, ready, error: cameraError, captureFrame } = useCamera(step === 'camera');
  const grab = useCallback(() => captureFrame(480, 0.8), [captureFrame]);
  const challenge = useChallengeCapture({ purpose: 'enrolment', grab });

  const enrol = useCallback(async () => {
    setError(null);
    const burst = await challenge.run();
    if (!burst) {
      // The capture panel shows its own error; aborted runs stay quiet.
      return;
    }
    setStep('saving');

    const form = new FormData();
    appendBurst(form, burst.challenge, burst.frames);
    const result = await api.postForm<{ enrolled: boolean }>('/enroll', form);

    if (!result.success) {
      const detail = (result.detail && typeof result.detail === 'object'
        ? result.detail : {}) as EnrolFailure;
      setError({
        message: failureMessage(detail.failureReason, result.error ?? 'Could not save your face. Try again.'),
        expected: detail.expectedSteps,
        observed: detail.observedSequence,
      });
      challenge.reset();
      started.current = false;
      setStep('choose');
      return;
    }
    // Re-read the session so faceEnrolled flips and the guard stops sending
    // us back here.
    await refreshUser();
    setStep('done');
    setTimeout(() => navigate('/dashboard', { replace: true }), 1200);
  }, [challenge, navigate, refreshUser]);

  // Start the challenge as soon as the camera is live.
  useEffect(() => {
    if (step !== 'camera' || !ready || started.current) return;
    started.current = true;
    void enrol();
  }, [step, ready, enrol]);

  const leaveCamera = () => {
    challenge.reset();
    started.current = false;
    setStep('choose');
  };

  // ── Choose method ──────────────────────────────────────────
  if (step === 'choose') {
    return (
      <div className="h-screen w-full bg-background flex flex-col">
        <div className="bg-primary px-6 pt-14 pb-10">
          <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center mb-4">
            <Camera className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white">Enrol Your Face</h1>
          <p className="text-white/70 text-sm mt-1">
            Your face is required for verification during attendance
          </p>
        </div>

        <div className="flex-1 px-6 -mt-4 space-y-4 overflow-y-auto pb-6">
          <div className="bg-card rounded-2xl border border-border shadow-sm p-4 flex gap-3">
            <div className="w-10 h-10 bg-secondary/10 rounded-xl flex items-center justify-center flex-shrink-0">
              <CheckCircle className="w-5 h-5 text-secondary" />
            </div>
            <div>
              <p className="font-semibold text-foreground text-sm">How this works</p>
              <p className="text-muted-foreground text-xs mt-0.5 leading-relaxed">
                Look straight at the camera, then follow the 2–3 head movements shown on screen.
                Hold each movement until the next instruction appears. It takes about 5 seconds.
              </p>
            </div>
          </div>

          <div className="bg-card rounded-2xl border border-border shadow-sm p-4">
            <p className="font-semibold text-foreground text-sm mb-3">Guidelines</p>
            <div className="space-y-2">
              {[
                'Hold the phone at eye level, face centred',
                'Good lighting — avoid shadows',
                'No glasses, hats or face coverings',
                'Make sure nobody else is in the frame',
              ].map((tip) => (
                <div key={tip} className="flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-secondary flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-muted-foreground">{tip}</p>
                </div>
              ))}
            </div>
          </div>

          {(error || cameraError) && (
            <div className="rounded-xl border border-danger/30 bg-danger/5 p-4 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-danger flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm text-foreground">{error?.message ?? cameraError}</p>
                {error?.expected && error.expected.length > 0 && (
                  <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <p className="font-semibold text-foreground mb-1">We asked for</p>
                      <ol className="space-y-0.5 text-muted-foreground">
                        {error.expected.map((s, i) => <li key={`e${i}`}>{i + 1}. {stepText(s)}</li>)}
                      </ol>
                    </div>
                    <div>
                      <p className="font-semibold text-foreground mb-1">We saw</p>
                      <ol className="space-y-0.5 text-muted-foreground">
                        {error.observed && error.observed.length > 0
                          ? error.observed.map((s, i) => <li key={`o${i}`}>{i + 1}. {stepText(s)}</li>)
                          : <li>No clear movement</li>}
                      </ol>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="space-y-3 pt-2">
            <button
              onClick={() => { setError(null); started.current = false; setStep('camera'); }}
              className="w-full flex items-center gap-4 bg-primary p-4 rounded-2xl active:scale-[0.98] transition-transform"
            >
              <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center flex-shrink-0">
                {error ? <RefreshCw className="w-6 h-6 text-white" /> : <Camera className="w-6 h-6 text-white" />}
              </div>
              <div className="text-left flex-1">
                <p className="font-bold text-white">{error ? 'Try Again' : 'Start Face Scan'}</p>
                <p className="text-white/70 text-xs mt-0.5">Use your camera right now</p>
              </div>
              <ArrowRight className="w-5 h-5 text-white/60" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── Camera / saving ────────────────────────────────────────
  if (step === 'camera' || step === 'saving') {
    const saving = step === 'saving';
    return (
      <div className="h-screen w-full bg-gray-900 flex flex-col items-center justify-center px-6">
        <div className="relative flex items-center justify-center mb-6">
          <div className="w-64 h-80 rounded-3xl border-2 border-white/30 flex items-center justify-center relative bg-gray-800 overflow-hidden">
            {/* Mirrored preview; the uploaded frames are not mirrored. muted +
                playsInline are required for autoplay on iOS Safari. */}
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className={`absolute inset-0 h-full w-full object-cover -scale-x-100 ${ready ? '' : 'opacity-0'}`}
            />
            {!ready && <User className="w-24 h-24 text-white/20" />}
            <ChallengeOverlay
              phase={challenge.phase}
              segment={challenge.segment}
              progress={challenge.progress}
              countdown={challenge.countdown}
            />
          </div>
        </div>

        {challenge.challenge && !saving && challenge.phase !== 'error' && (
          <div className="w-full max-w-xs mb-4">
            <ChallengeSteps steps={challenge.challenge.steps} current={challenge.segment} tone="dark" />
          </div>
        )}

        {cameraError || challenge.phase === 'error' ? (
          <>
            <p className="text-white font-semibold text-base px-4 text-center">
              {cameraError ?? challenge.error}
            </p>
            <div className="mt-4 flex gap-3">
              {!cameraError && (
                <button
                  onClick={() => void enrol()}
                  className="px-6 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-medium"
                >
                  Try again
                </button>
              )}
              <button
                onClick={leaveCamera}
                className="px-6 py-2 rounded-xl bg-white/10 text-white text-sm font-medium"
              >
                Go back
              </button>
            </div>
          </>
        ) : (
          <p className="text-white font-semibold text-lg animate-pulse">
            {saving
              ? 'Checking and saving...'
              : !ready
                ? 'Starting camera...'
                : challenge.phase === 'requesting'
                  ? 'Preparing...'
                  : 'Follow the movements'}
          </p>
        )}
      </div>
    );
  }

  // ── Done ───────────────────────────────────────────────────
  return (
    <div className="h-screen w-full bg-background flex flex-col items-center justify-center px-6">
      <div className="text-center space-y-4">
        <div className="w-20 h-20 bg-secondary/10 rounded-full flex items-center justify-center mx-auto">
          <CheckCircle className="w-10 h-10 text-secondary" />
        </div>
        <h2 className="text-2xl font-bold text-foreground">Face Enrolled!</h2>
        <p className="text-muted-foreground text-sm">
          Your face has been enrolled successfully.
        </p>
        <p className="text-muted-foreground text-xs animate-pulse">Continuing to app...</p>
      </div>
    </div>
  );
}

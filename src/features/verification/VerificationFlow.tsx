import { useState, useEffect, useCallback } from 'react';
import { CheckCircle, XCircle, MapPin, Camera, RefreshCw, Navigation, Eye } from 'lucide-react';
import { useVerificationStore, type AlertVerdict } from './store';
import type { VerificationType } from './types';
import { useCamera } from '@/hooks/useCamera';
import { useGeolocation } from '@/hooks/useGeolocation';
import { useSiteStore } from '@/store/siteStore';
import { checkGeofence } from '@/lib/geo';
import { GeofenceMap } from '@/components/GeofenceMap';
import { ChallengeOverlay, ChallengeSteps, useChallengeCapture } from './ChallengeCapture';
import { failureMessage, STEP_TEXT, type ChallengePurpose, type ChallengeStep } from './challenge';

interface VerificationFlowProps {
  type: VerificationType;
  employeeId: string;
  shiftId: string;
  siteId: string;
  siteName: string;
  /** Required when type is 'session-alert' — the alert being answered. */
  alertId?: string;
  onComplete: (success: boolean) => void;
  onBack: () => void;
}

type FlowPhase = 'geofence' | 'face-scan' | 'done';

/** What the server said went wrong, in a form the result screen can show. */
interface Failure {
  reason: string | null;
  message: string;
  expected?: string[] | null;
  observed?: string[] | null;
}

const PURPOSE: Record<VerificationType, ChallengePurpose> = {
  'check-in': 'check_in',
  'check-out': 'check_out',
  'session-alert': 'alert_response',
};

/** Failures that a second attempt at the face scan cannot fix. */
const NOT_RETRYABLE_AT_CAMERA = new Set(['outside_geofence', 'clock_skew', 'no_template']);

function stepText(step: string): string {
  return STEP_TEXT[step as ChallengeStep] ?? step;
}

export function VerificationFlow({ type, employeeId, shiftId, siteId, siteName, alertId, onComplete, onBack }: VerificationFlowProps) {
  const { currentSession, startVerification, advanceStep, completeVerification, submitToServer, submitAlertResponse } =
    useVerificationStore();
  const { videoRef, ready: cameraReady, error: cameraError, captureFrame } = useCamera(true);
  const { position } = useGeolocation(true);
  const markType = type === 'check-out' ? 'check-out' : 'check-in';
  const [phase, setPhase] = useState<FlowPhase>('geofence');
  const [submitting, setSubmitting] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);

  // Was `useState(true)` with a hardcoded 35m against a 100m radius, so this
  // screen said "inside the assigned site" no matter where the employee stood.
  // The server still rejected the submission, which made a correct refusal look
  // like a bug arriving from nowhere at the end of the flow.
  const site = useSiteStore((s) => s.getById(siteId));
  const fence = site && position
    ? checkGeofence(site.latitude, site.longitude, site.radius,
                    position.latitude, position.longitude)
    : null;
  const locating = !position;
  const isInside = fence?.inside ?? false;
  const distance = fence ? Math.round(fence.distanceM) : null;
  const radius = site?.radius ?? null;

  // 480 px wide, unmirrored JPEGs — the server's burst budget assumes this size.
  const grab = useCallback(() => captureFrame(480, 0.8), [captureFrame]);
  const challenge = useChallengeCapture({ purpose: PURPOSE[type], alertId, grab });

  useEffect(() => {
    startVerification(type, employeeId, shiftId, siteId, siteName);
  }, []);

  // Geofence phase. Advisory only: the server re-checks the position it is sent.
  const handleGeofenceVerify = useCallback(() => {
    if (!currentSession) return;
    advanceStep('geofence');
    setTimeout(() => setPhase('face-scan'), 800);
  }, [currentSession, advanceStep]);

  const fail = (f: Failure) => {
    setFailure(f);
    completeVerification(false, f.message);
    setPhase('done');
  };

  /**
   * Fetch a challenge, record the burst while the person follows it, upload it
   * and let the SERVER decide. Nothing on the phone decides liveness any more:
   * the server checks that the requested movements happened, in order, by the
   * same live person.
   *
   * `expiredRetries` covers the one case worth retrying silently: the
   * challenge expired between capture and upload (slow network). A fresh
   * challenge restarts the capture cleanly.
   */
  const runScan = async (expiredRetries = 1): Promise<void> => {
    setFailure(null);
    const burst = await challenge.run();
    if (!burst) return; // error is shown by the capture panel, or it was aborted
    if (!position) {
      fail({ reason: null, message: 'Waiting for a GPS fix. Check location permission.' });
      return;
    }

    setSubmitting(true);
    const shared = {
      challenge: burst.challenge,
      frames: burst.frames,
      latitude: position.latitude,
      longitude: position.longitude,
      accuracy: position.accuracy,
    };

    let ok = false;
    let reason: string | null = null;
    let fallback: string | undefined;
    let expected: string[] | null | undefined;
    let observed: string[] | null | undefined;

    // An alert response goes to the alert, not to attendance. Routing it
    // through /check-in would file a second check-in mark for the day.
    if (type === 'session-alert' && alertId) {
      const outcome = await submitAlertResponse({ alertId, ...shared });
      setSubmitting(false);
      if (!outcome.success || !outcome.data) {
        fail({ reason: null, message: outcome.error ?? 'Verification failed' });
        return;
      }
      ok = outcome.data.status === 'verified';
      reason = outcome.data.failureReason ?? null;
      fallback = alertFallback(outcome.data);
      expected = outcome.data.expectedSteps;
      observed = outcome.data.observedSequence;
    } else {
      const outcome = await submitToServer({ ...shared, siteId, shiftId, markType });
      setSubmitting(false);
      if (!outcome.success || !outcome.data) {
        fail({ reason: null, message: outcome.error ?? 'Verification failed' });
        return;
      }
      ok = outcome.data.status === 'verified';
      reason = outcome.data.failureReason;
      fallback = outcome.data.reason ?? outcome.data.status;
      expected = outcome.data.expectedSteps;
      observed = outcome.data.observedSequence;
    }

    if (ok) {
      advanceStep('liveness');
      advanceStep('face');
      completeVerification(true);
      challenge.reset();
      setPhase('done');
      return;
    }
    if (reason === 'challenge_expired' && expiredRetries > 0) {
      await runScan(expiredRetries - 1);
      return;
    }
    fail({ reason, message: failureMessage(reason, fallback), expected, observed });
  };

  /** Start over at the camera (or the map, if the position was the problem). */
  const retry = () => {
    const backToMap = failure?.reason === 'outside_geofence';
    setFailure(null);
    challenge.reset();
    startVerification(type, employeeId, shiftId, siteId, siteName);
    if (backToMap) {
      setPhase('geofence');
    } else {
      advanceStep('geofence');
      setPhase('face-scan');
    }
  };

  /** Older alert verdicts carry only booleans: name the check that failed. */
  const alertFallback = (verdict: AlertVerdict): string => {
    if (verdict.status === 'missed') return 'You responded after the deadline';
    if (verdict.locationVerified === false) return 'You are outside the site geofence';
    if (verdict.livenessVerified === false) return 'Liveness check failed';
    if (verdict.faceVerified === false) return 'Face did not match your enrolled profile';
    return 'Verification failed';
  };

  // GEOFENCE SCREEN
  if (phase === 'geofence') {
    return (
      <div className="h-screen w-full bg-background flex flex-col">
        <div className="bg-primary p-6 pb-8">
          <button onClick={onBack} className="text-white mb-4">← Back</button>
          <h1 className="text-2xl font-bold text-white">Location Verification</h1>
          <p className="text-white/80 text-sm mt-1">{siteName}</p>
        </div>
        <div className="flex-1 px-6 py-6 space-y-4 overflow-y-auto">
          {/* The real fence and the real device position, replacing a static
              "Map View" tile that showed neither. */}
          {site ? (
            <GeofenceMap
              latitude={site.latitude}
              longitude={site.longitude}
              radius={site.radius}
              device={position}
              inside={isInside}
              label={site.name}
              className="w-full aspect-square"
            />
          ) : (
            <div className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">
              This shift's site has no coordinates on record.
            </div>
          )}
          <div className={`rounded-xl shadow-sm border-2 p-4 ${
            locating ? 'border-border bg-muted/30'
              : isInside ? 'border-secondary bg-secondary/5' : 'border-danger bg-danger/5'
          }`}>
            <div className="flex items-start gap-3">
              <div className={`p-2 rounded-lg ${
                locating ? 'bg-muted' : isInside ? 'bg-secondary/10' : 'bg-danger/10'
              }`}>
                <Navigation className={`w-6 h-6 ${
                  locating ? 'text-muted-foreground'
                    : isInside ? 'text-secondary' : 'text-danger'
                }`} />
              </div>
              <div className="flex-1">
                <h3 className={`font-bold mb-1 ${
                  locating ? 'text-foreground'
                    : isInside ? 'text-secondary' : 'text-danger'
                }`}>
                  {locating
                    ? 'Finding your location...'
                    : isInside
                      ? 'You are inside the assigned site'
                      : 'You are outside the assigned site'}
                </h3>
                <div className="space-y-1 text-sm text-foreground">
                  <p>
                    Distance from site:{' '}
                    <span className="font-semibold">
                      {distance !== null ? `${distance}m` : '—'}
                    </span>
                  </p>
                  <p>
                    Allowed radius:{' '}
                    <span className="font-semibold">
                      {radius !== null ? `${radius}m` : 'not set'}
                    </span>
                  </p>
                </div>
              </div>
            </div>
          </div>
          <div className="bg-muted/50 rounded-xl p-4 space-y-2">
            <h4 className="font-semibold text-foreground text-sm">Location Details</h4>
            <div className="space-y-1 text-sm text-muted-foreground">
              <p>Site: {siteName}</p>
              <p>Geofence Radius: {radius !== null ? `${radius}m` : 'not set'}</p>
              <p>Current Distance: {distance !== null ? `${distance}m from center` : 'unknown'}</p>
              {/* The real reading. "GPS Accuracy: High" was printed
                  unconditionally, including with no fix at all. */}
              <p>
                GPS Accuracy:{' '}
                {position?.accuracy ? `±${Math.round(position.accuracy)}m` : 'waiting for a fix'}
              </p>
            </div>
          </div>
        </div>
        <div className="p-6 border-t border-border bg-card">
          <button onClick={handleGeofenceVerify} disabled={!isInside} className="w-full inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium h-10 px-6 bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:pointer-events-none">
            {locating
              ? 'Waiting for your location...'
              : isInside
                ? 'Start Face Verification'
                : 'Cannot Verify — Outside Geofence'}
          </button>
          {!isInside && !locating && (
            <p className="text-xs text-center text-muted-foreground mt-2">
              Move inside the assigned site to mark attendance
            </p>
          )}
        </div>
      </div>
    );
  }

  // FACE VERIFICATION SCREEN
  if (phase === 'face-scan') {
    const busy = challenge.phase === 'requesting' || challenge.phase === 'countdown'
      || challenge.phase === 'capturing' || submitting;
    return (
      <div className="h-screen w-full bg-background flex flex-col">
        <div className="bg-primary p-6 pb-8">
          <button
            onClick={() => { challenge.reset(); setPhase('geofence'); }}
            disabled={submitting}
            className="text-white mb-4 disabled:opacity-50"
          >
            ← Back
          </button>
          <h1 className="text-2xl font-bold text-white">Face Verification</h1>
          <p className="text-white/80 text-sm mt-1">Follow the movements shown on screen</p>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center px-6 pb-24 overflow-y-auto">
          <div className="w-full max-w-sm space-y-6">
            <div className="relative aspect-square bg-gradient-to-br from-primary/10 to-primary/5 rounded-3xl border-4 border-primary/20 flex items-center justify-center overflow-hidden">
              {/* Live preview, mirrored so moving left looks like moving left.
                  The frames sent to the server are NOT mirrored. muted and
                  playsInline are required for autoplay on iOS Safari. */}
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className={`absolute inset-0 h-full w-full object-cover -scale-x-100 ${cameraReady ? '' : 'opacity-0'}`}
              />
              {!cameraReady && (
                <div className="text-center">
                  <Camera className="w-20 h-20 text-primary mx-auto mb-4" />
                  <p className="text-muted-foreground px-6 text-sm">
                    {cameraError ?? 'Starting camera...'}
                  </p>
                </div>
              )}
              {busy && <div className="absolute inset-12 border-4 border-primary rounded-full" />}
              <ChallengeOverlay
                phase={challenge.phase}
                segment={challenge.segment}
                progress={challenge.progress}
                countdown={challenge.countdown}
              />
            </div>
            <div className="space-y-3">
              {challenge.challenge && challenge.phase !== 'idle' ? (
                <div className="bg-muted/50 rounded-xl p-4">
                  <h4 className="font-semibold text-foreground text-sm mb-2">Do these movements, in order</h4>
                  <ChallengeSteps steps={challenge.challenge.steps} current={challenge.segment} />
                </div>
              ) : (
                <div className="bg-muted/50 rounded-xl p-4">
                  <h4 className="font-semibold text-foreground text-sm mb-2">How this works</h4>
                  <ul className="space-y-1 text-sm text-muted-foreground">
                    <li>• Hold the phone at eye level, face fully in the frame</li>
                    <li>• You'll be shown 2–3 head movements to follow</li>
                    <li>• Hold each movement until the next instruction</li>
                  </ul>
                </div>
              )}
              {challenge.phase === 'error' && challenge.error && (
                <div className="rounded-xl border-2 border-danger/20 bg-danger/5 p-3 text-sm text-foreground">
                  {challenge.error}
                </div>
              )}
              {submitting ? (
                <div className="text-center">
                  <div className="inline-flex items-center gap-2 text-primary">
                    <RefreshCw className="w-5 h-5 animate-spin" />
                    <span className="font-semibold">Verifying...</span>
                  </div>
                </div>
              ) : challenge.phase === 'idle' || challenge.phase === 'error' ? (
                <button
                  onClick={() => void runScan()}
                  disabled={!cameraReady}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium h-10 px-6 bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  {!cameraReady ? 'Waiting for camera...' : challenge.phase === 'error' ? 'Try Again' : 'Start Verification'}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // VERIFICATION RESULT
  const isSuccess = currentSession?.result?.success ?? !failure;
  const showMovements = failure?.expected && failure.expected.length > 0;
  return (
    <div className="h-screen w-full bg-background flex flex-col items-center justify-center px-6 pb-24 overflow-y-auto">
      <div className="w-full max-w-sm space-y-6">
        {isSuccess ? (
          <>
            <div className="text-center">
              <div className="inline-flex p-6 bg-secondary/10 rounded-full mb-4">
                <CheckCircle className="w-20 h-20 text-secondary" strokeWidth={2} />
              </div>
              <h1 className="text-2xl font-bold text-foreground mb-2">Attendance Verified!</h1>
              <p className="text-muted-foreground">Your {type === 'session-alert' ? 'alert response' : type} has been recorded successfully</p>
            </div>
            <div className="bg-card rounded-xl shadow-sm border border-border p-4">
              <div className="space-y-3">
                <div className="flex items-center gap-3 pb-3 border-b border-border">
                  <div className="bg-secondary/10 p-2 rounded-lg"><CheckCircle className="w-5 h-5 text-secondary" /></div>
                  <div className="flex-1">
                    <p className="text-sm text-muted-foreground">Verification Status</p>
                    <p className="font-semibold text-foreground">All Checks Passed</p>
                  </div>
                </div>
                <div className="space-y-2">
                  {[
                    { icon: MapPin, label: 'Location Verified' },
                    { icon: Eye, label: 'Liveness Verified' },
                    { icon: Camera, label: 'Face Verified' },
                  ].map(({ icon: Icon, label }) => (
                    <div key={label} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Icon className="w-4 h-4 text-secondary" />
                        <span className="text-sm text-foreground">{label}</span>
                      </div>
                      <CheckCircle className="w-5 h-5 text-secondary" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="rounded-xl shadow-sm border border-border p-4 bg-muted/50">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Time</span>
                  <span className="font-semibold text-foreground">{new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Site</span>
                  <span className="font-semibold text-foreground">{siteName}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Date</span>
                  <span className="font-semibold text-foreground">{new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</span>
                </div>
              </div>
            </div>
            <button onClick={() => onComplete(true)} className="w-full inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium h-10 px-6 bg-primary text-primary-foreground hover:bg-primary/90">
              {/* A successful check-in continues to check-out rather than home, so
                  the label has to say where it actually goes. */}
              {type === 'check-in' ? 'Continue to Check-Out' : 'Go to Home'}
            </button>
          </>
        ) : (
          <>
            <div className="text-center">
              <div className="inline-flex p-6 bg-danger/10 rounded-full mb-4">
                <XCircle className="w-20 h-20 text-danger" strokeWidth={2} />
              </div>
              <h1 className="text-2xl font-bold text-foreground mb-2">Verification Failed</h1>
              <p className="text-muted-foreground">We couldn't verify your attendance</p>
            </div>
            <div className="rounded-xl shadow-sm border-2 border-danger/20 bg-danger/5 p-4">
              <div className="flex items-start gap-3">
                <XCircle className="w-5 h-5 text-danger mt-0.5" />
                <div className="flex-1">
                  <h4 className="font-semibold text-danger mb-1">Reason for Failure</h4>
                  <p className="text-sm text-foreground">
                    {failure?.message || currentSession?.result?.failureReason || 'Verification failed. Please try again.'}
                  </p>
                  {showMovements && (
                    <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <p className="font-semibold text-foreground mb-1">We asked for</p>
                        <ol className="space-y-0.5 text-muted-foreground">
                          {failure!.expected!.map((s, i) => <li key={`e${i}`}>{i + 1}. {stepText(s)}</li>)}
                        </ol>
                      </div>
                      <div>
                        <p className="font-semibold text-foreground mb-1">We saw</p>
                        <ol className="space-y-0.5 text-muted-foreground">
                          {failure!.observed && failure!.observed.length > 0
                            ? failure!.observed.map((s, i) => <li key={`o${i}`}>{i + 1}. {stepText(s)}</li>)
                            : <li>No clear movement</li>}
                        </ol>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
            {!(failure?.reason && NOT_RETRYABLE_AT_CAMERA.has(failure.reason) && failure.reason !== 'outside_geofence') && (
              <button onClick={retry} className="w-full inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium h-10 px-6 bg-primary text-primary-foreground hover:bg-primary/90">
                Try Again
              </button>
            )}
            <button onClick={() => onComplete(false)} className="w-full inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium h-10 px-6 border border-border bg-card text-foreground hover:bg-muted">
              Back
            </button>
          </>
        )}
      </div>
    </div>
  );
}

import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle, XCircle, MapPin, Camera, RefreshCw, Navigation, Loader2, Eye } from 'lucide-react';
import { useVerificationStore, type AlertVerdict } from './store';
import { getProcessingMessage, getSuccessMessage } from './utils';
import type { VerificationType } from './types';
import { VERIFICATION_TIMEOUT_MS } from '@/constants';
import { useCamera } from '@/hooks/useCamera';
import { useGeolocation } from '@/hooks/useGeolocation';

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

type FlowPhase = 'geofence' | 'face-scan' | 'processing' | 'done';

export function VerificationFlow({ type, employeeId, shiftId, siteId, siteName, alertId, onComplete, onBack }: VerificationFlowProps) {
  const { currentSession, startVerification, advanceStep, completeVerification, submitToServer, submitAlertResponse } =
    useVerificationStore();
  const { videoRef, ready: cameraReady, error: cameraError, capture } = useCamera(true);
  const { position } = useGeolocation(true);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const markType = type === 'check-out' ? 'check-out' : 'check-in';
  const [phase, setPhase] = useState<FlowPhase>('geofence');
  const [scanStep, setScanStep] = useState<'ready' | 'scanning' | 'processing'>('ready');
  const [scanInstruction, setScanInstruction] = useState('Position your face inside the frame');
  const [scanProgress, setScanProgress] = useState(0);
  const [isInside] = useState(true);
  const distance = 35;
  const radius = 100;

  useEffect(() => {
    startVerification(type, employeeId, shiftId, siteId, siteName);
  }, []);

  // Geofence phase — simulate location check
  const handleGeofenceVerify = useCallback(() => {
    if (!currentSession) return;
    advanceStep('geofence');
    setTimeout(() => setPhase('face-scan'), 800);
  }, [currentSession, advanceStep]);

  // Face scan phase
  useEffect(() => {
    if (phase !== 'face-scan' || scanStep !== 'scanning') return;
    const instructions = ['Look straight at the camera', 'Blink twice', 'Turn your head slightly left', 'Turn your head slightly right', 'Verifying identity...'];
    let idx = 0;
    const interval = setInterval(() => {
      if (idx < instructions.length) {
        setScanInstruction(instructions[idx]);
        setScanProgress(((idx + 1) / instructions.length) * 100);
        idx++;
      } else {
        clearInterval(interval);
        advanceStep('liveness');
        setScanStep('processing');
        // Hand off to the server. Everything above is on-device and advisory;
        // this is the call that actually records attendance (doc §3.1).
        void submit();
      }
    }, VERIFICATION_TIMEOUT_MS);
    return () => clearInterval(interval);
  }, [phase, scanStep]);

  /** Capture a frame, post it, and let the SERVER decide the outcome. */
  const submit = async () => {
    setSubmitError(null);
    const frame = await capture();
    if (!frame) {
      setSubmitError('Could not capture a frame from the camera.');
      completeVerification(false, 'Camera capture failed');
      setPhase('done');
      return;
    }
    if (!position) {
      setSubmitError('Waiting for a GPS fix. Check location permission.');
      completeVerification(false, 'No GPS fix');
      setPhase('done');
      return;
    }

    const shared = {
      frame,
      latitude: position.latitude,
      longitude: position.longitude,
      accuracy: position.accuracy,
      // A hint only — the server re-runs its own anti-spoof on the frame.
      livenessPassed: true,
    };

    // An alert response goes to the alert, not to attendance. Routing it
    // through /check-in would file a second check-in mark for the day.
    if (type === 'session-alert' && alertId) {
      const outcome = await submitAlertResponse({ alertId, ...shared });
      if (!outcome.success || !outcome.data) {
        setSubmitError(outcome.error ?? 'Verification failed');
        completeVerification(false, outcome.error);
        setPhase('done');
        return;
      }
      const ok = outcome.data.status === 'verified';
      if (ok) advanceStep('face');
      const why = !ok ? failureReason(outcome.data) : undefined;
      completeVerification(ok, why);
      if (!ok) setSubmitError(why ?? 'Verification failed');
      setPhase('done');
      return;
    }

    const outcome = await submitToServer({ ...shared, siteId, shiftId, markType });

    if (!outcome.success || !outcome.data) {
      setSubmitError(outcome.error ?? 'Verification failed');
      completeVerification(false, outcome.error);
      setPhase('done');
      return;
    }

    const verified = outcome.data.status === 'verified';
    if (verified) advanceStep('face');
    completeVerification(verified, outcome.data.reason ?? undefined);
    if (!verified) setSubmitError(outcome.data.reason ?? outcome.data.status);
    setPhase('done');
  };

  /** Name the check that actually failed, rather than "verification failed". */
  const failureReason = (verdict: AlertVerdict): string => {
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
          <div className="bg-card rounded-xl shadow-sm border border-border p-4 aspect-square bg-muted flex items-center justify-center">
            <div className="text-center">
              <MapPin className="w-16 h-16 text-primary mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">Map View</p>
            </div>
          </div>
          <div className={`rounded-xl shadow-sm border-2 p-4 ${isInside ? 'border-secondary bg-secondary/5' : 'border-danger bg-danger/5'}`}>
            <div className="flex items-start gap-3">
              <div className={`p-2 rounded-lg ${isInside ? 'bg-secondary/10' : 'bg-danger/10'}`}>
                <Navigation className={`w-6 h-6 ${isInside ? 'text-secondary' : 'text-danger'}`} />
              </div>
              <div className="flex-1">
                <h3 className={`font-bold mb-1 ${isInside ? 'text-secondary' : 'text-danger'}`}>
                  {isInside ? 'You are inside the assigned site' : 'You are outside the assigned site'}
                </h3>
                <div className="space-y-1 text-sm text-foreground">
                  <p>Distance from site: <span className="font-semibold">{distance}m</span></p>
                  <p>Allowed radius: <span className="font-semibold">{radius}m</span></p>
                </div>
              </div>
            </div>
          </div>
          <div className="bg-muted/50 rounded-xl p-4 space-y-2">
            <h4 className="font-semibold text-foreground text-sm">Location Details</h4>
            <div className="space-y-1 text-sm text-muted-foreground">
              <p>Site: {siteName}</p>
              <p>Geofence Radius: {radius}m</p>
              <p>Current Distance: {distance}m from center</p>
              <p>GPS Accuracy: High</p>
            </div>
          </div>
          <button className="w-full inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium h-10 px-6 border bg-background text-foreground hover:bg-accent hover:text-accent-foreground">
            <RefreshCw className="w-5 h-5 mr-2" />Refresh Location
          </button>
        </div>
        <div className="p-6 border-t border-border bg-card">
          <button onClick={handleGeofenceVerify} disabled={!isInside} className="w-full inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium h-10 px-6 bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:pointer-events-none">
            {isInside ? 'Start Face Verification' : 'Cannot Verify — Outside Geofence'}
          </button>
          {!isInside && <p className="text-xs text-center text-muted-foreground mt-2">Move inside the assigned site to mark attendance</p>}
        </div>
      </div>
    );
  }

  // FACE VERIFICATION SCREEN
  if (phase === 'face-scan') {
    return (
      <div className="h-screen w-full bg-background flex flex-col">
        <div className="bg-primary p-6 pb-8">
          <button onClick={() => setPhase('geofence')} className="text-white mb-4">← Back</button>
          <h1 className="text-2xl font-bold text-white">Face Verification</h1>
          <p className="text-white/80 text-sm mt-1">Follow the instructions</p>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center px-6 pb-24">
          <div className="w-full max-w-sm space-y-6">
            <div className="relative aspect-square bg-gradient-to-br from-primary/10 to-primary/5 rounded-3xl border-4 border-primary/20 flex items-center justify-center overflow-hidden">
              {/* Live preview. muted+playsInline are required for autoplay
                  on iOS Safari, which the PWA path depends on. */}
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className={`absolute inset-0 h-full w-full object-cover ${cameraReady ? '' : 'opacity-0'}`}
              />
              {!cameraReady && (
                <div className="text-center">
                  <Camera className="w-20 h-20 text-primary mx-auto mb-4" />
                  <p className="text-muted-foreground px-6 text-sm">
                    {cameraError ?? 'Starting camera...'}
                  </p>
                </div>
              )}
              {(scanStep === 'scanning' || scanStep === 'processing') && (
                <>
                  <div className="absolute inset-0 bg-muted/20" />
                  <div className="absolute inset-8 border-4 border-white rounded-full animate-pulse" />
                  <div className="absolute inset-12 border-4 border-primary rounded-full" />
                </>
              )}
              {scanStep === 'scanning' && (
                <div className="absolute top-4 left-4 right-4 bg-black/60 backdrop-blur-sm rounded-xl p-3">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-white text-sm font-semibold">{scanInstruction}</span>
                    <span className="text-white text-xs">{Math.round(scanProgress)}%</span>
                  </div>
                  <div className="h-1.5 bg-white/20 rounded-full overflow-hidden">
                    <div className="h-full bg-secondary transition-all duration-300" style={{ width: `${scanProgress}%` }} />
                  </div>
                </div>
              )}
            </div>
            <div className="space-y-3">
              <div className="bg-muted/50 rounded-xl p-4">
                <h4 className="font-semibold text-foreground text-sm mb-2">Verification Steps</h4>
                <ul className="space-y-1 text-sm text-muted-foreground">
                  <li className={scanStep !== 'ready' ? 'line-through text-secondary' : ''}>• Position face in frame</li>
                  <li className={scanStep === 'processing' ? 'line-through text-secondary' : ''}>• Follow liveness instructions</li>
                  <li>• Identity confirmation</li>
                </ul>
              </div>
              {scanStep === 'ready' && (
                <button
                  onClick={() => setScanStep('scanning')}
                  disabled={!cameraReady}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium h-10 px-6 bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  {cameraReady ? 'Start Verification' : 'Waiting for camera...'}
                </button>
              )}
              {scanStep === 'processing' && (
                <div className="text-center">
                  <div className="inline-flex items-center gap-2 text-primary">
                    <RefreshCw className="w-5 h-5 animate-spin" />
                    <span className="font-semibold">Processing verification...</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // VERIFICATION RESULT
  const isSuccess = currentSession?.result?.success ?? true;
  return (
    <div className="h-screen w-full bg-background flex flex-col items-center justify-center px-6 pb-24">
      <div className="w-full max-w-sm space-y-6">
        {isSuccess ? (
          <>
            <div className="text-center">
              <div className="inline-flex p-6 bg-secondary/10 rounded-full mb-4">
                <CheckCircle className="w-20 h-20 text-secondary" strokeWidth={2} />
              </div>
              <h1 className="text-2xl font-bold text-foreground mb-2">Attendance Verified!</h1>
              <p className="text-muted-foreground">Your {type === 'session-alert' ? 'alert response' : 'check-in'} has been recorded successfully</p>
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
                <div>
                  <h4 className="font-semibold text-danger mb-1">Reason for Failure</h4>
                  <p className="text-sm text-foreground">{submitError || currentSession?.result?.failureReason || 'Face not matched with enrolled profile'}</p>
                </div>
              </div>
            </div>
          </>
        )}
        <button onClick={() => onComplete(isSuccess)} className="w-full inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium h-10 px-6 bg-primary text-primary-foreground hover:bg-primary/90">
          {isSuccess ? 'Go to Home' : 'Try Again'}
        </button>
      </div>
    </div>
  );
}

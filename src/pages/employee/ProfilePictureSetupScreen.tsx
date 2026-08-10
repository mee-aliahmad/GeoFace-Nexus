import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, CheckCircle, User, ArrowRight, RefreshCw, AlertCircle } from 'lucide-react';
import { useCamera } from '@/hooks/useCamera';
import { useAuthStore } from '@/store/authStore';
import { api } from '@/lib/api';

type Step = 'choose' | 'camera' | 'preview' | 'saving' | 'done';

/** How long the viewfinder holds before grabbing the frame. */
const HOLD_STILL_MS = 1500;

/**
 * First-login face enrolment.
 *
 * Camera only — there is deliberately no "upload from gallery". This photo is
 * the template every later check-in is matched against, so it has to be taken
 * live: a gallery image could be a photograph of anyone, which would make the
 * whole verification chain meaningless.
 *
 * The frame goes to POST /enroll, which stores the template and puts the image
 * in Cloudinary. The server rejects a second enrolment from an employee, so
 * this screen is genuinely one-time.
 */
export default function ProfilePictureSetupScreen() {
  const navigate = useNavigate();
  const refreshUser = useAuthStore((s) => s.restore);

  const [step, setStep] = useState<Step>('choose');
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Held separately from the preview URL: the object URL is for display, this
  // is what actually gets uploaded.
  const frameRef = useRef<Blob | null>(null);

  // The stream only runs on the camera step, so the indicator light is not on
  // while the employee reads the guidelines.
  const { videoRef, ready, error: cameraError, capture } = useCamera(step === 'camera');

  useEffect(() => {
    if (step !== 'camera' || !ready) return;
    const timer = setTimeout(async () => {
      const frame = await capture();
      if (!frame) {
        setError('Could not capture a frame. Try again.');
        setStep('choose');
        return;
      }
      frameRef.current = frame;
      setPreview(URL.createObjectURL(frame));
      setStep('preview');
    }, HOLD_STILL_MS);
    return () => clearTimeout(timer);
  }, [step, ready, capture]);

  // Revoke on unmount so the captured frame is not held in memory.
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const handleRetake = () => {
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    frameRef.current = null;
    setError(null);
    setStep('choose');
  };

  const handleConfirm = async () => {
    if (!frameRef.current) return;
    setStep('saving');
    setError(null);

    const form = new FormData();
    form.append('frames', frameRef.current, 'enrol.jpg');
    const result = await api.postForm<{ enrolled: boolean }>('/enroll', form);

    if (!result.success) {
      setError(result.error ?? 'Could not save your photo. Try again.');
      setStep('preview');
      return;
    }
    // Re-read the session so faceEnrolled flips and the guard stops sending
    // us back here.
    await refreshUser();
    setStep('done');
    setTimeout(() => navigate('/dashboard', { replace: true }), 1200);
  };

  // ── Choose method ──────────────────────────────────────────
  if (step === 'choose') {
    return (
      <div className="h-screen w-full bg-background flex flex-col">
        <div className="bg-primary px-6 pt-14 pb-10">
          <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center mb-4">
            <Camera className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white">Upload Your Photo</h1>
          <p className="text-white/70 text-sm mt-1">
            Your profile picture is required for face verification during attendance
          </p>
        </div>

        <div className="flex-1 px-6 -mt-4 space-y-4 overflow-y-auto pb-6">
          <div className="bg-card rounded-2xl border border-border shadow-sm p-4 flex gap-3">
            <div className="w-10 h-10 bg-secondary/10 rounded-xl flex items-center justify-center flex-shrink-0">
              <CheckCircle className="w-5 h-5 text-secondary" />
            </div>
            <div>
              <p className="font-semibold text-foreground text-sm">Why is this needed?</p>
              <p className="text-muted-foreground text-xs mt-0.5 leading-relaxed">
                Your photo is used to verify your identity during check-in and random session alerts. Make sure your face is clearly visible.
              </p>
            </div>
          </div>

          <div className="bg-card rounded-2xl border border-border shadow-sm p-4">
            <p className="font-semibold text-foreground text-sm mb-3">Photo Guidelines</p>
            <div className="space-y-2">
              {[
                'Face clearly visible and centred',
                'Good lighting — avoid shadows',
                'No glasses, hats or face coverings',
                'Neutral background preferred',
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
              <p className="text-sm text-foreground">{error ?? cameraError}</p>
            </div>
          )}

          <div className="space-y-3 pt-2">
            <button
              onClick={() => { setError(null); setStep('camera'); }}
              className="w-full flex items-center gap-4 bg-primary p-4 rounded-2xl active:scale-[0.98] transition-transform"
            >
              <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center flex-shrink-0">
                <Camera className="w-6 h-6 text-white" />
              </div>
              <div className="text-left flex-1">
                <p className="font-bold text-white">Take a Photo</p>
                <p className="text-white/70 text-xs mt-0.5">Use your camera right now</p>
              </div>
              <ArrowRight className="w-5 h-5 text-white/60" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── Camera ─────────────────────────────────────────────────
  if (step === 'camera') {
    return (
      <div className="h-screen w-full bg-gray-900 flex flex-col items-center justify-center">
        <div className="relative flex items-center justify-center mb-6">
          <div className="w-64 h-80 rounded-3xl border-2 border-white/30 flex items-center justify-center relative bg-gray-800 overflow-hidden">
            {/* muted + playsInline are required for autoplay on iOS Safari,
                which the PWA path depends on. */}
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className={`absolute inset-0 h-full w-full object-cover ${ready ? '' : 'opacity-0'}`}
            />
            {!ready && <User className="w-24 h-24 text-white/20" />}
            {[
              'top-0 left-0 border-t-2 border-l-2 rounded-tl-2xl',
              'top-0 right-0 border-t-2 border-r-2 rounded-tr-2xl',
              'bottom-0 left-0 border-b-2 border-l-2 rounded-bl-2xl',
              'bottom-0 right-0 border-b-2 border-r-2 rounded-br-2xl',
            ].map((cls, i) => (
              <div key={i} className={`absolute w-8 h-8 border-white ${cls}`} />
            ))}
          </div>
        </div>
        {cameraError ? (
          <>
            <p className="text-white font-semibold text-lg px-8 text-center">{cameraError}</p>
            <button
              onClick={() => setStep('choose')}
              className="mt-4 px-6 py-2 rounded-xl bg-white/10 text-white text-sm font-medium"
            >
              Go back
            </button>
          </>
        ) : (
          <>
            <p className="text-white font-semibold text-lg animate-pulse">
              {ready ? 'Capturing photo...' : 'Starting camera...'}
            </p>
            <p className="text-white/50 text-sm mt-1">Hold still</p>
          </>
        )}
      </div>
    );
  }

  // ── Preview ────────────────────────────────────────────────
  if (step === 'preview' || step === 'saving') {
    const saving = step === 'saving';
    return (
      <div className="h-screen w-full bg-background flex flex-col">
        <div className="bg-primary px-6 pt-14 pb-10">
          <h1 className="text-2xl font-bold text-white">Review Your Photo</h1>
          <p className="text-white/70 text-sm mt-1">Make sure your face is clear and well-lit</p>
        </div>

        <div className="flex-1 px-6 -mt-4 flex flex-col gap-4 overflow-y-auto">
          <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
            {preview ? (
              <img src={preview} alt="Profile preview" className="w-full aspect-[3/4] object-cover" />
            ) : (
              <div className="w-full aspect-[3/4] bg-gradient-to-br from-gray-100 to-gray-200 flex flex-col items-center justify-center gap-3">
                <div className="w-28 h-28 rounded-full bg-white border-4 border-gray-300 flex items-center justify-center">
                  <User className="w-16 h-16 text-gray-400" />
                </div>
                <p className="text-sm text-gray-400">Photo preview</p>
              </div>
            )}
          </div>

          {error ? (
            <div className="rounded-xl border border-danger/30 bg-danger/5 p-4 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-danger flex-shrink-0 mt-0.5" />
              <p className="text-sm text-foreground">{error}</p>
            </div>
          ) : (
            <div className="bg-secondary/10 border border-secondary/30 rounded-xl p-4 flex items-center gap-3">
              <CheckCircle className="w-5 h-5 text-secondary flex-shrink-0" />
              {/* Says captured, not "quality looks good" — nothing here has
                  scored the image, and claiming otherwise would be a lie the
                  employee can't check. */}
              <p className="text-sm font-medium text-secondary">Photo captured</p>
            </div>
          )}

          <div className="flex gap-3 pb-6">
            <button
              onClick={handleRetake}
              disabled={saving}
              className="flex-1 flex items-center justify-center gap-2 border border-border bg-card rounded-2xl py-4 font-semibold text-foreground active:scale-[0.98] transition-transform disabled:opacity-50"
            >
              <RefreshCw className="w-4 h-4" />
              Retake
            </button>
            <button
              onClick={handleConfirm}
              disabled={saving}
              className="flex-1 rounded-2xl py-4 font-semibold bg-primary text-primary-foreground active:scale-[0.98] transition-transform disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Use This Photo'}
            </button>
          </div>
        </div>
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
        <h2 className="text-2xl font-bold text-foreground">Photo Saved!</h2>
        <p className="text-muted-foreground text-sm">
          Your profile picture has been uploaded successfully.
        </p>
        <p className="text-muted-foreground text-xs animate-pulse">Continuing to app...</p>
      </div>
    </div>
  );
}

import { useNavigate } from 'react-router-dom';
import { MapPin, Camera } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';

export default function PermissionScreen() {
  const navigate = useNavigate();
  const faceEnrolled = useAuthStore((s) => s.user?.faceEnrolled ?? false);

  const handleContinue = () => {
    localStorage.setItem('gfn_permissions_granted', 'true');
    // A new hire has no face template yet, and every check-in would fail
    // without one, so enrolment comes before the app proper.
    navigate(faceEnrolled ? '/dashboard' : '/setup-photo', { replace: true });
  };

  return (
    <div className="min-h-screen bg-background flex justify-center">
      <div className="w-full max-w-[430px] relative">
        <div className="h-screen w-full bg-background flex flex-col">
          <div className="flex-1 flex flex-col px-6 pt-12 pb-24">
            <div className="mb-8">
              <h1 className="text-3xl font-bold text-foreground mb-2">Permissions Required</h1>
              <p className="text-muted-foreground">We need access to verify your attendance</p>
            </div>

            <div className="flex-1 space-y-4">
              <div className="bg-card rounded-2xl border border-border shadow-sm p-5">
                <div className="flex gap-4">
                  <div className="bg-primary/10 p-3 rounded-xl h-fit">
                    <MapPin className="w-6 h-6 text-primary" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-bold text-foreground mb-1">Location Access</h3>
                    <p className="text-sm text-muted-foreground">
                      Used to verify you are at your assigned site during check-in and random alerts
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-card rounded-2xl border border-border shadow-sm p-5">
                <div className="flex gap-4">
                  <div className="bg-primary/10 p-3 rounded-xl h-fit">
                    <Camera className="w-6 h-6 text-primary" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-bold text-foreground mb-1">Camera Access</h3>
                    <p className="text-sm text-muted-foreground">
                      Used for face recognition and liveness verification to confirm your identity
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-border shadow-sm p-5 bg-muted/50">
                <p className="text-sm text-muted-foreground">
                  🔒 <span className="font-semibold">Privacy Notice:</span> Verification is only used for attendance and shift alerts. Your data is securely stored and never shared.
                </p>
              </div>
            </div>

            <button onClick={handleContinue} className="w-full py-3 bg-primary text-primary-foreground rounded-xl font-semibold hover:bg-primary/90 transition-colors">
              Continue
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

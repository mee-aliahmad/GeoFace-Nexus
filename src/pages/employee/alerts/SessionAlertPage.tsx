import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Clock, MapPin, Bell } from 'lucide-react';
import { useAlertStore } from '@/store/alertStore';
import { useAuthStore } from '@/store/authStore';
import { useShiftStore } from '@/store/shiftStore';
import { VerificationFlow } from '@/features/verification';
import { ALERT_RESPONSE_TIME_LIMIT } from '@/constants';

export default function SessionAlertPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const alert = useAlertStore((s) => s.getAlertById)(id || '');
  const refreshAlerts = useAlertStore((s) => s.fetch);
  const shift = useShiftStore((s) => s.getShiftById)(alert?.shiftId || '');
  const [showVerification, setShowVerification] = useState(false);
  const [countdown, setCountdown] = useState(ALERT_RESPONSE_TIME_LIMIT);

  useEffect(() => {
    if (alert?.status !== 'pending') return;
    const timer = setInterval(() => setCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(timer);
  }, [alert]);

  if (!alert) return <div className="p-6 text-center text-muted-foreground">Alert not found</div>;

  // No longer gated on `shift`: an ad-hoc alert has no linked shift, and
  // requiring one silently disabled the Respond button for those.
  if (showVerification) {
    return (
      <VerificationFlow
        type="session-alert"
        employeeId={alert.employeeId}
        shiftId={alert.shiftId}
        siteId={alert.siteId}
        siteName={alert.siteName}
        alertId={alert.id}
        onComplete={() => {
          // The server decided the outcome; re-read it rather than assuming.
          void refreshAlerts();
          navigate('/alerts', { replace: true });
        }}
        onBack={() => setShowVerification(false)}
      />
    );
  }

  const mins = Math.floor(countdown / 60);
  const secs = countdown % 60;

  return (
    <div className="h-full flex flex-col">
      <div className="bg-gradient-to-br from-amber-500 to-amber-600 px-6 pt-12 pb-8">
        <button onClick={() => navigate('/alerts')} className="text-white/70 mb-3 flex items-center gap-1 text-sm"><ArrowLeft className="w-4 h-4" /> Back</button>
        <div className="flex items-center gap-2 mb-2"><Bell className="w-6 h-6 text-white" /><h1 className="text-2xl font-bold text-white">Session Alert</h1></div>
        <p className="text-white/80 text-sm">Respond to verify your presence</p>
      </div>
      <div className="px-6 py-6 space-y-4 flex-1">
        {alert.status === 'pending' && (
          <div className="bg-amber-50 border-2 border-amber-200 rounded-xl p-5 text-center">
            <p className="text-sm text-amber-700 mb-2">Time Remaining</p>
            <p className="text-4xl font-bold text-amber-800 font-mono">{String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}</p>
            <p className="text-xs text-amber-600 mt-2">Respond before deadline</p>
          </div>
        )}
        <div className="bg-card rounded-xl shadow-sm border border-border p-4 space-y-3">
          <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg"><MapPin className="w-5 h-5 text-primary" /><div><p className="text-xs text-muted-foreground">Site</p><p className="text-sm font-medium text-foreground">{alert.siteName}</p></div></div>
          <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg"><Clock className="w-5 h-5 text-primary" /><div><p className="text-xs text-muted-foreground">Scheduled Time</p><p className="text-sm font-medium text-foreground">{alert.scheduledTime} — Deadline: {alert.responseDeadline}</p></div></div>
        </div>
      </div>
      {alert.status === 'pending' && (
        <div className="p-6 border-t border-border bg-card">
          <button onClick={() => setShowVerification(true)} className="w-full py-3 bg-primary text-primary-foreground rounded-xl font-semibold hover:bg-primary/90 transition-colors">Respond Now</button>
        </div>
      )}
    </div>
  );
}

import { useNavigate } from 'react-router-dom';
import { Clock, MapPin, CheckCircle, LogOut, AlertTriangle } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useShiftStore } from '@/store/shiftStore';
import { useAttendanceStore } from '@/store/attendanceStore';
import { useSiteStore } from '@/store/siteStore';
import { useGeolocation } from '@/hooks/useGeolocation';
import { checkGeofence } from '@/lib/geo';
import { GeofenceMap } from '@/components/GeofenceMap';
import { minutesUntilShiftEnd } from '@/lib/shiftTime';

/** Shown once the employee has checked in — the other half of the loop. */
export default function CheckOutPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const employeeId = user?.id ?? '';
  const activeShift = useShiftStore((s) => s.getActiveShift)(employeeId);
  const record = useAttendanceStore((s) => s.getTodayRecord)(employeeId);
  const site = useSiteStore((s) => (activeShift ? s.getById(activeShift.siteId) : undefined));
  const { position } = useGeolocation(true);

  const fence = site && position
    ? checkGeofence(site.latitude, site.longitude, site.radius, position.latitude, position.longitude)
    : null;
  const inside = fence?.inside ?? false;

  if (!activeShift) {
    return (
      <div className="h-screen flex flex-col items-center justify-center px-6 text-center">
        <Clock className="w-16 h-16 text-muted-foreground mb-4" />
        <h2 className="text-xl font-bold text-foreground mb-2">No Active Shift</h2>
        <p className="text-sm text-muted-foreground mb-6">There is nothing to check out of right now</p>
        <button onClick={() => navigate('/dashboard')} className="w-full max-w-xs py-3 bg-primary text-primary-foreground rounded-xl font-semibold">
          Go to Dashboard
        </button>
      </div>
    );
  }

  const minutesLeft = minutesUntilShiftEnd(activeShift.date, activeShift.endTime);
  const endingSoon = minutesLeft !== null && minutesLeft <= 15;
  const overdue = minutesLeft !== null && minutesLeft < 0;

  return (
    <div className="h-screen w-full bg-background flex flex-col">
      <div className="bg-gradient-to-br from-primary to-primary/90 p-6 pb-12">
        <div className="text-center text-white space-y-2">
          <h1 className="text-2xl font-bold">Shift In Progress</h1>
          <p className="text-white/80">Check out when your shift ends</p>
        </div>
      </div>

      <div className="flex-1 px-6 -mt-6 pb-24 overflow-y-auto">
        {(endingSoon || overdue) && (
          <div className={`rounded-2xl border-2 p-4 mb-4 ${overdue ? 'bg-danger/5 border-danger/20' : 'bg-warning/5 border-warning/20'}`}>
            <div className="flex items-start gap-3">
              <AlertTriangle className={`w-5 h-5 mt-0.5 ${overdue ? 'text-danger' : 'text-warning'}`} />
              <div>
                <h3 className={`font-bold text-sm ${overdue ? 'text-danger' : 'text-warning'}`}>
                  {overdue ? 'Your shift has ended' : 'Your shift ends soon'}
                </h3>
                <p className="text-xs text-foreground mt-0.5">
                  {overdue
                    ? `Ended ${Math.abs(minutesLeft!)} minutes ago. Please check out now.`
                    : `${minutesLeft} minutes remaining. Check out before you leave the site.`}
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="bg-card rounded-2xl border-2 border-primary/20 shadow-sm p-5 mb-4">
          <div className="flex items-center gap-2 mb-3">
            <div className="bg-secondary/10 p-1.5 rounded-lg"><CheckCircle className="w-4 h-4 text-secondary" /></div>
            <span className="text-sm font-semibold text-secondary">Checked in at {record?.checkInTime ?? '--:--'}</span>
          </div>

          <h2 className="text-xl font-bold text-foreground mb-1">{activeShift.siteName}</h2>
          <p className="text-sm text-muted-foreground mb-4">{site?.address ?? ''}</p>

          <div className="grid grid-cols-2 gap-3">
            <div className="bg-muted/50 rounded-lg p-3">
              <div className="flex items-center gap-2 mb-1">
                <Clock className="w-4 h-4 text-muted-foreground" />
                <span className="text-xs text-muted-foreground">Shift Ends</span>
              </div>
              <p className="font-bold text-foreground">{activeShift.endTime}</p>
            </div>
            <div className="bg-muted/50 rounded-lg p-3">
              <div className="flex items-center gap-2 mb-1">
                <MapPin className="w-4 h-4 text-muted-foreground" />
                <span className="text-xs text-muted-foreground">Location</span>
              </div>
              <p className={`font-bold ${inside ? 'text-secondary' : 'text-danger'}`}>
                {inside ? 'On site' : fence ? `${Math.round(fence.distanceM)}m away` : 'Locating...'}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-card rounded-2xl border border-border shadow-sm p-5 mb-4">
          <h3 className="font-bold text-foreground text-sm mb-3">Your Location</h3>
          {site ? (
            <GeofenceMap
              latitude={site.latitude}
              longitude={site.longitude}
              radius={site.radius}
              device={position}
              inside={inside}
              label={site.name}
              className="w-full h-44"
            />
          ) : (
            <div className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">Site coordinates unavailable.</div>
          )}
        </div>
      </div>

      <div className="p-6 border-t border-border bg-card">
        <button
          onClick={() => navigate('/check-out/verify')}
          disabled={!inside}
          className="w-full py-3 bg-danger text-danger-foreground rounded-xl font-semibold hover:bg-danger/90 transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2"
        >
          <LogOut className="w-5 h-5" />Mark Check-Out
        </button>
        {!inside && (
          <p className="text-xs text-center text-muted-foreground mt-2">
            Move inside the assigned site to check out
          </p>
        )}
      </div>
    </div>
  );
}

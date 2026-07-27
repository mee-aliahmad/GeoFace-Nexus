import { useNavigate } from 'react-router-dom';
import { MapPin, Clock, CheckCircle, XCircle, Navigation } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useShiftStore } from '@/store/shiftStore';
import { useAttendanceStore } from '@/store/attendanceStore';

export default function CheckInPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const getActiveShift = useShiftStore((s) => s.getActiveShift);
  const isCheckedIn = useAttendanceStore((s) => s.isCheckedIn);
  const employeeId = user?.id || 'EMP001';
  const activeShift = getActiveShift(employeeId);
  const alreadyCheckedIn = isCheckedIn(employeeId);

  const isInsideGeofence = true;
  const currentShift = activeShift
    ? {
        site: activeShift.siteName,
        address: '123 Main Street, Downtown',
        startTime: activeShift.startTime,
        endTime: activeShift.endTime,
        distance: 35,
        radius: 100,
      }
    : {
        site: 'Central Plaza Shopping Mall',
        address: '123 Main Street, Downtown',
        startTime: '08:00 AM',
        endTime: '08:00 PM',
        distance: 35,
        radius: 100,
      };

  if (!activeShift) {
    return (
      <div className="h-screen flex flex-col items-center justify-center px-6 text-center">
        <Clock className="w-16 h-16 text-muted-foreground mb-4" />
        <h2 className="text-xl font-bold text-foreground mb-2">No Active Shift</h2>
        <p className="text-sm text-muted-foreground mb-6">You don't have an active shift right now</p>
        <button onClick={() => navigate('/dashboard')} className="w-full max-w-xs py-3 bg-primary text-primary-foreground rounded-xl font-semibold">Go to Dashboard</button>
      </div>
    );
  }

  if (alreadyCheckedIn) {
    return (
      <div className="h-screen flex flex-col items-center justify-center px-6 text-center">
        <div className="bg-secondary/10 p-6 rounded-full mb-4"><Navigation className="w-16 h-16 text-secondary" /></div>
        <h2 className="text-xl font-bold text-foreground mb-2">Already Checked In</h2>
        <p className="text-sm text-muted-foreground mb-6">You've already marked your attendance for this shift</p>
        <button onClick={() => navigate('/dashboard')} className="w-full max-w-xs py-3 bg-primary text-primary-foreground rounded-xl font-semibold">Go to Dashboard</button>
      </div>
    );
  }

  return (
    <div className="h-screen w-full bg-background flex flex-col">
      <div className="bg-gradient-to-br from-primary to-primary/90 p-6 pb-12">
        <div className="text-center text-white space-y-2">
          <h1 className="text-2xl font-bold">Ready to Start?</h1>
          <p className="text-white/80">Mark your attendance to begin your shift</p>
        </div>
      </div>

      <div className="flex-1 px-6 -mt-6 pb-24 overflow-y-auto">
        <div className="bg-card rounded-2xl border-2 border-primary/20 shadow-sm p-5 mb-4">
          <div className="mb-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="bg-primary/10 p-1.5 rounded-lg">
                <MapPin className="w-4 h-4 text-primary" />
              </div>
              <span className="text-sm font-semibold text-muted-foreground">Today's Shift</span>
            </div>
            <h2 className="text-xl font-bold text-foreground mb-1">{currentShift.site}</h2>
            <p className="text-sm text-muted-foreground">{currentShift.address}</p>
          </div>

          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="bg-muted/50 rounded-lg p-3">
              <div className="flex items-center gap-2 mb-1">
                <Clock className="w-4 h-4 text-muted-foreground" />
                <span className="text-xs text-muted-foreground">Start Time</span>
              </div>
              <p className="font-bold text-foreground">{currentShift.startTime}</p>
            </div>
            <div className="bg-muted/50 rounded-lg p-3">
              <div className="flex items-center gap-2 mb-1">
                <Clock className="w-4 h-4 text-muted-foreground" />
                <span className="text-xs text-muted-foreground">End Time</span>
              </div>
              <p className="font-bold text-foreground">{currentShift.endTime}</p>
            </div>
          </div>

          <div className={`rounded-xl p-4 border-2 ${
            isInsideGeofence
              ? 'bg-secondary/5 border-secondary/20'
              : 'bg-danger/5 border-danger/20'
          }`}>
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${
                isInsideGeofence ? 'bg-secondary/10' : 'bg-danger/10'
              }`}>
                {isInsideGeofence ? (
                  <CheckCircle className="w-6 h-6 text-secondary" />
                ) : (
                  <XCircle className="w-6 h-6 text-danger" />
                )}
              </div>
              <div className="flex-1">
                <h3 className={`font-bold mb-0.5 ${
                  isInsideGeofence ? 'text-secondary' : 'text-danger'
                }`}>
                  {isInsideGeofence ? 'Inside Assigned Site' : 'Outside Assigned Site'}
                </h3>
                <p className="text-sm text-foreground">
                  You are <span className="font-semibold">{currentShift.distance}m</span> from site center
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Allowed radius: {currentShift.radius}m
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-card rounded-2xl border border-border shadow-sm p-5 bg-muted/30 mb-4">
          <h3 className="font-bold text-foreground mb-3">What happens next?</h3>
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <div className="bg-primary/10 w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                <span className="text-xs font-bold text-primary">1</span>
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">Location Verification</p>
                <p className="text-xs text-muted-foreground">We'll confirm you're at the assigned site</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="bg-primary/10 w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                <span className="text-xs font-bold text-primary">2</span>
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">Face Recognition</p>
                <p className="text-xs text-muted-foreground">Quick face scan with liveness detection</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="bg-primary/10 w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                <span className="text-xs font-bold text-primary">3</span>
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">Start Your Shift</p>
                <p className="text-xs text-muted-foreground">You're all set and attendance is recorded</p>
              </div>
            </div>
          </div>
        </div>

        <div className="aspect-video bg-muted rounded-xl flex items-center justify-center mb-4">
          <div className="text-center">
            <Navigation className="w-12 h-12 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">Location Map Preview</p>
          </div>
        </div>

        <button
          onClick={() => navigate('/check-in/verify')}
          disabled={!isInsideGeofence}
          className="w-full py-3 bg-primary text-primary-foreground rounded-xl font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50 mb-3"
        >
          {isInsideGeofence ? 'Mark Check-In' : 'Move Inside Geofence to Check-In'}
        </button>

        {!isInsideGeofence && (
          <p className="text-xs text-center text-muted-foreground mb-3">
            You must be within {currentShift.radius}m of the site to mark attendance
          </p>
        )}

        <button
          onClick={() => navigate('/dashboard')}
          className="w-full text-center text-sm text-muted-foreground font-medium py-2"
        >
          Skip for now, go to dashboard
        </button>
      </div>
    </div>
  );
}

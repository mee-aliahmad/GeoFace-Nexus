import { useNavigate } from 'react-router-dom';
import { MapPin, Clock, AlertCircle, FileText, CalendarDays, CheckCircle, XCircle, AlertTriangle } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useShiftStore } from '@/store/shiftStore';
import { useAttendanceStore } from '@/store/attendanceStore';
import { useAlertStore } from '@/store/alertStore';
import { useEmployeeStore } from '@/store/employeeStore';
import { useSiteStore } from '@/store/siteStore';
import { useGeolocation } from '@/hooks/useGeolocation';
import { checkGeofence } from '@/lib/geo';
import { GeofenceMap } from '@/components/GeofenceMap';
import { minutesUntilShiftEnd } from '@/lib/shiftTime';

export default function DashboardPage() {
  const employees = useEmployeeStore((s) => s.employees);
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const employeeId = user?.id || 'EMP001';
  // Falls back to the signed-in user: the roster can be empty on a fresh
  // database, and `employees[0]` would then be undefined.
  const emp = employees.find((e) => e.id === employeeId)
    ?? { name: user?.name ?? '', designation: user?.designation ?? '' };
  const getActiveShift = useShiftStore((s) => s.getActiveShift);
  const shifts = useShiftStore((s) => s.shifts);
  const isCheckedIn = useAttendanceStore((s) => s.isCheckedIn);
  const todayRecord = useAttendanceStore((s) => s.getTodayRecord)(employeeId);
  const allAlerts = useAlertStore((s) => s.getEmployeeAlerts)(employeeId);

  const activeShift = getActiveShift(employeeId);
  // The card is headed "Today's Session Alerts" but was counting every alert
  // this employee has ever had, so a fresh shift opened at "0 of 6" with six
  // missed alerts inherited from previous days.
  const today = new Date().toISOString().split('T')[0];
  const alerts = allAlerts.filter(
    (a) => a.date === today && (!activeShift || a.shiftId === activeShift.id),
  );
  const checkedIn = isCheckedIn(employeeId);
  const completedAlerts = alerts.filter((a) => a.status === 'verified').length;
  // Was `alerts.length || 6`, which reported six pending alerts when the
  // employee had none at all.
  const totalAlerts = alerts.length;
  // Counted explicitly rather than as `total - completed`: that lumped missed
  // and failed alerts in with pending ones, so a missed alert was still shown
  // as awaiting a response the employee could no longer give.
  const missedAlerts = alerts.filter((a) => a.status === 'missed').length;
  const failedAlerts = alerts.filter((a) => a.status === 'failed').length;
  const pendingAlerts = alerts.filter((a) => a.status === 'pending').length;

  // Real site + live GPS, replacing a hardcoded `isInsideGeofence = true`.
  const site = useSiteStore((s) => (activeShift ? s.getById(activeShift.siteId) : undefined));
  const { position, error: locationError } = useGeolocation(true);
  const fence = site && position
    ? checkGeofence(site.latitude, site.longitude, site.radius, position.latitude, position.longitude)
    : null;
  // Advisory only — the server re-checks on /check-in (doc §3.1).
  const isInsideGeofence = fence?.inside ?? false;
  const minutesLeft = activeShift ? minutesUntilShiftEnd(activeShift.date, activeShift.endTime) : null;

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';
  const dateStr = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  // No placeholder shift. This previously fell back to hardcoded prototype
  // data ("Central Plaza", checkedIn: true), so an employee whose only shift
  // was upcoming saw someone else's shift and a check-in that never happened.
  const currentShift = activeShift
    ? {
        site: activeShift.siteName,
        time: `${activeShift.startTime} - ${activeShift.endTime}`,
        status: activeShift.status,
        location: isInsideGeofence ? 'inside' : 'outside',
        checkedIn,
      }
    : null;

  // The next shift that has not started yet, so the card can say something
  // useful instead of going blank.
  const nextShift = !activeShift
    ? [...shifts]
        .filter((s) => s.employeeId === employeeId && s.status === 'upcoming')
        .sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`))[0]
    : undefined;

  const checkInTime = todayRecord?.checkInTime ?? null;

  return (
    <div className="h-screen w-full bg-background overflow-y-auto pb-24">
      <div className="px-6 pt-8 pb-6 bg-gradient-to-br from-primary to-primary/90">
        <div className="space-y-1">
          <p className="text-white/80 text-sm">{greeting}</p>
          <h1 className="text-2xl font-bold text-white">{emp.name}</h1>
          <p className="text-white/70 text-sm">{emp.designation}</p>
        </div>
        <p className="text-white/60 text-sm mt-4">{dateStr}</p>
      </div>

      <div className="px-6 space-y-4 -mt-4">
        {/* Current Shift Card */}
        {currentShift ? (
          <div className="bg-card rounded-2xl border-2 border-primary/20 shadow-sm p-5">
            <div className="flex items-start justify-between mb-3">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-bold text-foreground">Current Shift</h3>
                  <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-secondary/10 text-secondary capitalize">{currentShift.status}</span>
                </div>
                <p className="text-sm text-muted-foreground">{currentShift.site}</p>
              </div>
            </div>

            <div className="space-y-2 mb-4">
              <div className="flex items-center gap-2 text-sm">
                <Clock className="w-4 h-4 text-muted-foreground" />
                <span className="text-foreground">{currentShift.time}</span>
              </div>
              <div className="flex items-center gap-2">
                {currentShift.location === 'inside' ? (
                  <>
                    <CheckCircle className="w-4 h-4 text-secondary" />
                    <span className="text-sm text-secondary font-semibold">Inside Geofence</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 text-danger" />
                    <span className="text-sm text-danger font-semibold">Outside Assigned Site</span>
                  </>
                )}
              </div>
            </div>

            {currentShift.checkedIn ? (
              <div className="bg-secondary/10 border border-secondary/20 rounded-lg p-3 mb-3">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-secondary" />
                  <div>
                    <p className="text-sm font-semibold text-secondary">Checked In</p>
                    <p className="text-xs text-secondary/80">Today at {checkInTime ?? '--:--'}</p>
                  </div>
                </div>
              </div>
            ) : null}

            <button
              onClick={() => navigate(currentShift.checkedIn ? '/check-out' : '/check-in')}
              disabled={currentShift.location !== 'inside'}
              className={`w-full py-3 rounded-xl font-semibold transition-colors disabled:opacity-50 ${
                currentShift.checkedIn
                  ? 'bg-danger text-danger-foreground hover:bg-danger/90'
                  : 'bg-primary text-primary-foreground hover:bg-primary/90'
              }`}
            >
              {currentShift.checkedIn ? 'Mark Check-Out' : 'Mark Check-In'}
            </button>

            {currentShift.location !== 'inside' && !currentShift.checkedIn && (
              <p className="text-xs text-center text-muted-foreground mt-2">
                Move inside the assigned site to mark attendance
              </p>
            )}
          </div>
        ) : (
          /* Honest empty state. A shift only becomes "active" from five minutes
             before its start time, so an upcoming one is named here rather than
             pretending it is already running. */
          <div className="bg-card rounded-2xl border border-border shadow-sm p-5">
            <h3 className="font-bold text-foreground mb-1">No Active Shift</h3>
            {checkedIn ? (
              /* Still checked in with no live shift: the shift ended before a
                 check-out was recorded. Without a route out of here the
                 attendance record stays open indefinitely, and the panel
                 contradicted itself by reporting no shift while the employee
                 was, as far as the system knew, still on one. */
              <>
                <p className="text-sm text-muted-foreground mb-3">
                  Your shift has ended but you are still checked in
                  {todayRecord?.checkInTime ? ` since ${todayRecord.checkInTime}` : ''}.
                </p>
                <button
                  onClick={() => navigate('/check-out')}
                  className="w-full py-3 bg-danger text-danger-foreground rounded-xl font-semibold hover:bg-danger/90 transition-colors"
                >
                  Check Out Now
                </button>
              </>
            ) : nextShift ? (
              <>
                <p className="text-sm text-muted-foreground mb-3">
                  Your next shift has not started yet.
                </p>
                <div className="bg-muted/50 rounded-lg p-3 space-y-1">
                  <p className="text-sm font-semibold text-foreground">{nextShift.siteName}</p>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <CalendarDays className="w-4 h-4" />
                    <span>{nextShift.date}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Clock className="w-4 h-4" />
                    <span>{nextShift.startTime} - {nextShift.endTime}</span>
                  </div>
                </div>
                <button
                  onClick={() => navigate('/shifts')}
                  className="w-full mt-4 py-3 border border-border rounded-xl font-semibold text-foreground hover:bg-muted/50 transition-colors"
                >
                  View My Shifts
                </button>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                You have no shifts scheduled. Check back later.
              </p>
            )}
          </div>
        )}

        {/* Nudge to check out — otherwise a shift silently runs past its end
            with the employee still marked on site. */}
        {activeShift && checkedIn && minutesLeft !== null && minutesLeft <= 15 && (
          <div
            onClick={() => navigate('/check-out')}
            className={`rounded-2xl border-2 p-4 cursor-pointer ${minutesLeft < 0 ? 'bg-danger/5 border-danger/20' : 'bg-warning/5 border-warning/20'}`}
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className={`w-5 h-5 mt-0.5 ${minutesLeft < 0 ? 'text-danger' : 'text-warning'}`} />
              <div>
                <h3 className={`font-bold text-sm ${minutesLeft < 0 ? 'text-danger' : 'text-warning'}`}>
                  {minutesLeft < 0 ? 'Your shift has ended' : 'Your shift ends soon'}
                </h3>
                <p className="text-xs text-foreground mt-0.5">
                  {minutesLeft < 0
                    ? `Ended ${Math.abs(minutesLeft)} minutes ago — tap to check out.`
                    : `${minutesLeft} minutes remaining — tap to check out.`}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Only once checked in. Session alerts fire during a shift to confirm
            the employee is still on site, so before check-in there is nothing
            to respond to and the card was just noise. */}
        {/* Requires a live shift, not just an open check-in. Once the shift is
            over the card is history, and history belongs on /alerts — it was
            still showing "0 of 6, 6 missed" under a "No Active Shift" panel. */}
        {activeShift && checkedIn && totalAlerts > 0 && (
          <div className="bg-card rounded-2xl border border-border shadow-sm p-5 cursor-pointer" onClick={() => navigate('/alerts')}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-foreground">Today's Session Alerts</h3>
              <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-warning/10 text-warning">{completedAlerts} of {totalAlerts}</span>
            </div>
            <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-sm text-muted-foreground">
                {[
                  `${completedAlerts} completed`,
                  pendingAlerts > 0 ? `${pendingAlerts} pending` : null,
                  missedAlerts > 0 ? `${missedAlerts} missed` : null,
                  failedAlerts > 0 ? `${failedAlerts} failed` : null,
                ].filter(Boolean).join(' • ')}
              </p>
              {/* One segment per alert, coloured by its own outcome — a missed
                  alert reads red rather than sitting grey as if still open. */}
              <div className="flex gap-1 mt-2">
                {alerts.map((a) => (
                  <div
                    key={a.id}
                    title={a.status}
                    className={`h-1.5 flex-1 rounded-full ${
                      a.status === 'verified' ? 'bg-secondary'
                        : a.status === 'missed' ? 'bg-danger'
                        : a.status === 'failed' ? 'bg-warning'
                        : 'bg-muted'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {/* With a shift, this shows the site geofence and where you are inside
            it. Without one there is no fence to draw, so it falls back to the
            live position rather than an empty grey box. */}
        <div className="rounded-2xl border border-border shadow-sm p-5 bg-card">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-bold text-foreground text-sm">
              {site ? 'Site Location' : 'Your Location'}
            </h3>
            {site && fence ? (
              <span className={`text-[11px] font-semibold ${isInsideGeofence ? 'text-secondary' : 'text-danger'}`}>
                {isInsideGeofence ? 'Inside site' : `${Math.round(fence.distanceM)}m away`}
              </span>
            ) : position ? (
              <span className="text-[11px] text-muted-foreground">
                ±{Math.round(position.accuracy)}m accuracy
              </span>
            ) : null}
          </div>

          {site ? (
            <GeofenceMap
              latitude={site.latitude}
              longitude={site.longitude}
              radius={site.radius}
              device={position}
              inside={isInsideGeofence}
              label={site.name}
              className="w-full h-44"
            />
          ) : position ? (
            <GeofenceMap
              latitude={position.latitude}
              longitude={position.longitude}
              device={position}
              showSite={false}
              label="You are here"
              className="w-full h-44"
            />
          ) : (
            <div className="aspect-video bg-muted rounded-lg flex flex-col items-center justify-center gap-2">
              <MapPin className="w-8 h-8 text-muted-foreground" />
              <p className="text-xs text-muted-foreground">
                {locationError ?? 'Getting your location...'}
              </p>
            </div>
          )}

          {!site && (
            <p className="mt-3 text-[11px] text-muted-foreground">
              No shift is active, so no geofence is shown. This is your current position.
            </p>
          )}
        </div>

        {/* Quick Actions Grid */}
        <div className="grid grid-cols-2 gap-3">
          <div onClick={() => navigate('/leave')} className="bg-card rounded-2xl border border-border shadow-sm p-5 hover:shadow-md transition-shadow cursor-pointer">
            <div className="flex flex-col items-center gap-2 py-2">
              <div className="bg-info/10 p-3 rounded-xl">
                <CalendarDays className="w-6 h-6 text-info" />
              </div>
              <span className="text-sm font-semibold text-foreground">Apply Leave</span>
            </div>
          </div>

          <div onClick={() => navigate('/incidents/new')} className="bg-card rounded-2xl border border-border shadow-sm p-5 hover:shadow-md transition-shadow cursor-pointer">
            <div className="flex flex-col items-center gap-2 py-2">
              <div className="bg-danger/10 p-3 rounded-xl">
                <AlertCircle className="w-6 h-6 text-danger" />
              </div>
              <span className="text-sm font-semibold text-foreground">Report Incident</span>
            </div>
          </div>
        </div>

        {/* View Shift Details */}
        <div onClick={() => navigate('/shifts')} className="bg-card rounded-2xl border border-border shadow-sm p-5 cursor-pointer">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="bg-primary/10 p-2 rounded-lg">
                <FileText className="w-5 h-5 text-primary" />
              </div>
              <span className="font-semibold text-foreground">View Shift Details</span>
            </div>
            <span className="text-muted-foreground">›</span>
          </div>
        </div>
      </div>
    </div>
  );
}

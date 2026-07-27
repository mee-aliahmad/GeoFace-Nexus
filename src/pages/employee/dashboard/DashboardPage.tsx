import { useNavigate } from 'react-router-dom';
import { MapPin, Clock, AlertCircle, FileText, CalendarDays, CheckCircle, XCircle } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useShiftStore } from '@/store/shiftStore';
import { useAttendanceStore } from '@/store/attendanceStore';
import { useAlertStore } from '@/store/alertStore';
import { employees } from '@/data/employees';

export default function DashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const employeeId = user?.id || 'EMP001';
  const emp = employees.find((e) => e.id === employeeId) || employees[0];
  const getActiveShift = useShiftStore((s) => s.getActiveShift);
  const isCheckedIn = useAttendanceStore((s) => s.isCheckedIn);
  const alerts = useAlertStore((s) => s.getEmployeeAlerts)(employeeId);

  const activeShift = getActiveShift(employeeId);
  const checkedIn = isCheckedIn(employeeId);
  const completedAlerts = alerts.filter((a) => a.status === 'verified').length;
  const totalAlerts = alerts.length || 6;
  const isInsideGeofence = true;

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';
  const dateStr = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  const currentShift = activeShift
    ? { site: activeShift.siteName, time: `${activeShift.startTime} - ${activeShift.endTime}`, status: 'active', location: isInsideGeofence ? 'inside' : 'outside', checkedIn }
    : { site: 'Central Plaza Shopping Mall', time: '08:00 AM - 08:00 PM', status: 'active', location: 'inside', checkedIn: true };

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
                  <p className="text-xs text-secondary/80">Today at 08:02 AM</p>
                </div>
              </div>
            </div>
          ) : null}

          <button
            onClick={() => navigate(currentShift.checkedIn ? '/dashboard' : '/check-in')}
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

        {/* Session Alerts */}
        <div className="bg-card rounded-2xl border border-border shadow-sm p-5" onClick={() => navigate('/alerts')}>
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-bold text-foreground">Today's Session Alerts</h3>
            <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-warning/10 text-warning">{completedAlerts} of {totalAlerts}</span>
          </div>
          <div className="bg-muted/50 rounded-lg p-3">
            <p className="text-sm text-muted-foreground">{completedAlerts} completed • {totalAlerts - completedAlerts} pending</p>
            <div className="flex gap-1 mt-2">
              {Array.from({ length: totalAlerts }).map((_, i) => (
                <div key={i} className={`h-1.5 flex-1 rounded-full ${i < completedAlerts ? 'bg-secondary' : 'bg-muted'}`} />
              ))}
            </div>
          </div>
        </div>

        {/* Map Preview */}
        <div className="bg-card rounded-2xl border border-border shadow-sm p-5 bg-muted/30">
          <div className="aspect-video bg-muted rounded-lg flex items-center justify-center mb-2">
            <MapPin className="w-8 h-8 text-muted-foreground" />
          </div>
          <p className="text-sm text-muted-foreground text-center">Site Location Preview</p>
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

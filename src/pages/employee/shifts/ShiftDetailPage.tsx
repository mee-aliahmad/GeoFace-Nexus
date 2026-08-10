import { useParams, useNavigate } from 'react-router-dom';
import { MapPin, Clock, User, CheckCircle, XCircle } from 'lucide-react';
import { useShiftStore } from '@/store/shiftStore';
import { useAuthStore } from '@/store/authStore';
import { useAttendanceStore } from '@/store/attendanceStore';
import { useAlertStore } from '@/store/alertStore';
import { useEmployeeStore } from '@/store/employeeStore';

export default function ShiftDetailPage() {
  const employees = useEmployeeStore((s) => s.employees);
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const employeeId = user?.id || 'EMP001';
  const shifts = useShiftStore((s) => s.getEmployeeShifts)(employeeId);
  const shift = shifts.find((s) => s.id === id);
  // Falls back to the signed-in user; the roster can be empty.
  const emp = employees.find((e) => e.id === employeeId) ?? { name: user?.name ?? '' };
  const record = useAttendanceStore((s) => s.getEmployeeRecords)(employeeId).find((r) => r.shiftId === id);
  const alerts = useAlertStore((s) => s.getEmployeeAlerts)(employeeId);
  const shiftAlerts = alerts.filter((a) => a.shiftId === id);

  if (!shift) return <div className="h-screen flex items-center justify-center text-muted-foreground">Shift not found</div>;

  const completedAlerts = shiftAlerts.filter((a) => a.status === 'verified').length;
  const pendingAlerts = shiftAlerts.filter((a) => a.status === 'pending').length;
  const missedAlerts = shiftAlerts.filter((a) => a.status === 'missed').length;

  return (
    <div className="h-screen w-full bg-background overflow-y-auto pb-24">
      <div className="bg-primary p-6 pb-8">
        <button onClick={() => navigate('/shifts')} className="text-white mb-4">← Back</button>
        <h1 className="text-2xl font-bold text-white mb-1">Shift Details</h1>
        <p className="text-white/80 text-sm">Complete information</p>
      </div>

      <div className="px-6 space-y-4 -mt-4">
        {/* Main Shift Card */}
        <div className="bg-card rounded-2xl border-2 border-primary/20 shadow-sm p-5">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h3 className="font-bold text-foreground text-lg mb-1">{shift.siteName}</h3>
              <p className="text-sm text-muted-foreground">123 Main Street, Downtown</p>
            </div>
            <span className="px-2.5 py-1 text-[10px] font-semibold rounded-full bg-secondary/10 text-secondary capitalize">{shift.status}</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-xs text-muted-foreground mb-1">Date</p>
              <p className="font-semibold text-foreground">{shift.date}</p>
            </div>
            <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-xs text-muted-foreground mb-1">Shift Hours</p>
              <p className="font-semibold text-foreground">{shift.totalHours} hours</p>
            </div>
          </div>
        </div>

        {/* Shift Timing */}
        <div className="bg-card rounded-2xl border border-border shadow-sm p-5">
          <h4 className="font-semibold text-foreground mb-3">Shift Timing</h4>
          <div className="space-y-2">
            <div className="flex items-center justify-between"><span className="text-sm text-muted-foreground">Start Time</span><span className="font-semibold text-foreground">{shift.startTime}</span></div>
            <div className="flex items-center justify-between"><span className="text-sm text-muted-foreground">End Time</span><span className="font-semibold text-foreground">{shift.endTime}</span></div>
          </div>
        </div>

        {/* Assignment */}
        <div className="bg-card rounded-2xl border border-border shadow-sm p-5">
          <h4 className="font-semibold text-foreground mb-3">Assignment</h4>
          <div className="flex items-center gap-3">
            <div className="bg-primary/10 p-2 rounded-lg"><User className="w-5 h-5 text-primary" /></div>
            <div>
              <p className="text-sm text-muted-foreground">Assigned Employee</p>
              <p className="font-semibold text-foreground">{emp.name}</p>
            </div>
          </div>
        </div>

        {/* Geofence Information */}
        <div className="bg-card rounded-2xl border border-border shadow-sm p-5">
          <h4 className="font-semibold text-foreground mb-3">Geofence Information</h4>
          <div className="space-y-2">
            <div className="flex items-center justify-between"><span className="text-sm text-muted-foreground">Allowed Radius</span><span className="font-semibold text-foreground">100 meters</span></div>
            <div className="flex items-center justify-between"><span className="text-sm text-muted-foreground">Center Point</span><span className="font-semibold text-foreground">Main Entrance</span></div>
          </div>
        </div>

        {/* Attendance Status */}
        <div className="rounded-2xl border border-secondary/20 shadow-sm p-5 bg-secondary/5">
          <h4 className="font-semibold text-foreground mb-3">Attendance Status</h4>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Check-in</span>
              <div className="flex items-center gap-2">{record?.checkInTime ? <><CheckCircle className="w-4 h-4 text-secondary" /><span className="font-semibold text-foreground">{record.checkInTime}</span></> : <span className="font-semibold text-muted-foreground">Not yet</span>}</div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Check-out</span>
              <span className="font-semibold text-muted-foreground">{record?.checkOutTime || 'Not yet'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Hours Worked</span>
              <span className="font-semibold text-foreground">{record?.totalHours ? `${record.totalHours}h` : '—'}</span>
            </div>
          </div>
        </div>

        {/* Session Alerts */}
        <div className="bg-card rounded-2xl border border-border shadow-sm p-5">
          <h4 className="font-semibold text-foreground mb-3">Session Alerts</h4>
          <div className="space-y-2">
            <div className="flex items-center justify-between"><span className="text-sm text-muted-foreground">Total Alerts</span><span className="font-semibold text-foreground">{shiftAlerts.length || 6}</span></div>
            <div className="flex items-center justify-between"><div className="flex items-center gap-2"><CheckCircle className="w-4 h-4 text-secondary" /><span className="text-sm text-muted-foreground">Completed</span></div><span className="font-semibold text-secondary">{completedAlerts}</span></div>
            <div className="flex items-center justify-between"><div className="flex items-center gap-2"><Clock className="w-4 h-4 text-accent" /><span className="text-sm text-muted-foreground">Pending</span></div><span className="font-semibold text-accent">{pendingAlerts}</span></div>
            <div className="flex items-center justify-between"><div className="flex items-center gap-2"><XCircle className="w-4 h-4 text-danger" /><span className="text-sm text-muted-foreground">Missed</span></div><span className="font-semibold text-danger">{missedAlerts}</span></div>
          </div>
        </div>

        <button onClick={() => navigate('/check-in')} className="w-full py-3 bg-primary text-primary-foreground rounded-xl font-semibold hover:bg-primary/90 transition-colors">
          Start Attendance Verification
        </button>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { Calendar, Clock, CheckCircle, AlertCircle } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useAttendanceStore } from '@/store/attendanceStore';

export default function AttendanceHistoryPage() {
  const { user } = useAuthStore();
  const employeeId = user?.id || 'EMP001';
  const records = useAttendanceStore((s) => s.getEmployeeRecords)(employeeId);
  const [month, setMonth] = useState('May 2026');

  return (
    <div className="h-screen w-full bg-background overflow-y-auto pb-24">
      <div className="bg-primary p-6 pb-8">
        <h1 className="text-2xl font-bold text-white mb-1">Attendance History</h1>
        <p className="text-white/80 text-sm">Your attendance records</p>
      </div>

      <div className="px-6 -mt-4">
        <div className="mb-4">
          <select
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="px-4 py-2 rounded-lg border border-border bg-card text-foreground font-semibold focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option>May 2026</option>
            <option>April 2026</option>
            <option>March 2026</option>
          </select>
        </div>

        <div className="space-y-3 pb-6">
          {records.map((record) => (
            <div key={record.id} className="bg-card rounded-2xl border border-border shadow-sm p-5">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Calendar className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">{record.date}</span>
                  </div>
                  <h3 className="font-bold text-foreground">{record.siteName}</h3>
                </div>
                <span className="px-2.5 py-1 text-[10px] font-semibold rounded-full bg-secondary/10 text-secondary capitalize">Verified</span>
              </div>

              <div className="grid grid-cols-2 gap-3 mb-3">
                <div className="bg-muted/50 rounded-lg p-2">
                  <p className="text-xs text-muted-foreground mb-0.5">Check-in</p>
                  <p className="font-semibold text-foreground text-sm">{record.checkInTime || '—'}</p>
                </div>
                <div className="bg-muted/50 rounded-lg p-2">
                  <p className="text-xs text-muted-foreground mb-0.5">Check-out</p>
                  <p className="font-semibold text-foreground text-sm">{record.checkOutTime || 'In Progress'}</p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-border">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm font-semibold text-foreground">{record.totalHours ? `${record.totalHours}h` : '—'}</span>
                </div>
                {record.status === 'absent' || record.status === 'late' ? (
                  <div className="flex items-center gap-1 text-accent">
                    <AlertCircle className="w-4 h-4" />
                    <span className="text-sm font-semibold capitalize">{record.status}</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1 text-secondary">
                    <CheckCircle className="w-4 h-4" />
                    <span className="text-sm font-semibold">All alerts completed</span>
                  </div>
                )}
              </div>
            </div>
          ))}
          {records.length === 0 && <div className="text-center py-12 text-muted-foreground text-sm">No attendance records</div>}
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, MapPin, Clock } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useShiftStore } from '@/store/shiftStore';

const statusColors: Record<string, string> = { active: 'bg-secondary/10 text-secondary', upcoming: 'bg-info/10 text-info', completed: 'bg-muted text-muted-foreground' };

export default function ShiftsPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const employeeId = user?.id || 'EMP001';
  const shifts = useShiftStore((s) => s.getEmployeeShifts)(employeeId);
  const [filter, setFilter] = useState<'today' | 'upcoming' | 'completed'>('today');

  const filteredShifts = shifts.filter((s) => {
    if (filter === 'today') return s.status === 'active';
    if (filter === 'upcoming') return s.status === 'upcoming';
    if (filter === 'completed') return s.status === 'completed';
    return true;
  });

  return (
    <div className="h-screen w-full bg-background overflow-y-auto pb-24">
      <div className="bg-primary p-6 pb-8">
        <h1 className="text-2xl font-bold text-white mb-1">My Shifts</h1>
        <p className="text-white/80 text-sm">View your assigned shifts</p>
      </div>

      <div className="px-6 -mt-4">
        <div className="flex gap-2 overflow-x-auto pb-4 hide-scrollbar">
          {(['today', 'upcoming', 'completed'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-lg font-semibold text-sm whitespace-nowrap transition-colors ${
                filter === f
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-card text-muted-foreground border border-border'
              }`}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>

        <div className="space-y-3 pb-6">
          {filteredShifts.map((shift) => (
            <div key={shift.id} onClick={() => navigate(`/shifts/${shift.id}`)} className="bg-card rounded-2xl border border-border shadow-sm p-5 cursor-pointer">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Calendar className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">{shift.date}</span>
                  </div>
                  <h3 className="font-bold text-foreground">{shift.siteName}</h3>
                </div>
                <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-full capitalize ${statusColors[shift.status] || statusColors.upcoming}`}>{shift.status}</span>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Clock className="w-4 h-4" />
                  <span>{shift.startTime} - {shift.endTime}</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <MapPin className="w-4 h-4" />
                  <span>{shift.date}</span>
                </div>
              </div>

              <div className="mt-3 pt-3 border-t border-border flex justify-end">
                <span className="text-primary text-sm font-semibold">View Details →</span>
              </div>
            </div>
          ))}
          {filteredShifts.length === 0 && <div className="text-center py-12 text-muted-foreground text-sm">No shifts found</div>}
        </div>
      </div>
    </div>
  );
}

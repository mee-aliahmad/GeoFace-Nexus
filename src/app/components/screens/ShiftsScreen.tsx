import { Calendar, MapPin, Clock } from 'lucide-react';
import { Card } from '../ui/Card';
import { StatusBadge } from '../ui/StatusBadge';
import { useState } from 'react';

interface ShiftsScreenProps {
  onNavigate: (screen: string) => void;
}

export function ShiftsScreen({ onNavigate }: ShiftsScreenProps) {
  const [filter, setFilter] = useState<'today' | 'upcoming' | 'completed'>('today');

  const shifts = [
    {
      id: 1,
      date: 'May 14, 2026',
      site: 'Central Plaza Shopping Mall',
      time: '08:00 AM - 08:00 PM',
      status: 'active',
      day: 'Today',
    },
    {
      id: 2,
      date: 'May 15, 2026',
      site: 'Tech Park Office Complex',
      time: '09:00 AM - 06:00 PM',
      status: 'upcoming',
      day: 'Tomorrow',
    },
    {
      id: 3,
      date: 'May 16, 2026',
      site: 'Central Plaza Shopping Mall',
      time: '08:00 AM - 08:00 PM',
      status: 'upcoming',
      day: 'Friday',
    },
    {
      id: 4,
      date: 'May 13, 2026',
      site: 'Industrial Zone - Gate 3',
      time: '07:00 AM - 07:00 PM',
      status: 'completed',
      day: 'Yesterday',
    },
    {
      id: 5,
      date: 'May 12, 2026',
      site: 'Central Plaza Shopping Mall',
      time: '08:00 AM - 08:00 PM',
      status: 'completed',
      day: 'Monday',
    },
  ];

  const filteredShifts = shifts.filter((s) => {
    if (filter === 'today') return s.day === 'Today';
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
            <Card key={shift.id} onClick={() => onNavigate('shift-detail')}>
              <div className="flex items-start justify-between mb-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Calendar className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">{shift.day}</span>
                  </div>
                  <h3 className="font-bold text-foreground">{shift.site}</h3>
                </div>
                <StatusBadge status={shift.status as 'active' | 'upcoming' | 'completed'} />
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Clock className="w-4 h-4" />
                  <span>{shift.time}</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <MapPin className="w-4 h-4" />
                  <span>{shift.date}</span>
                </div>
              </div>

              <div className="mt-3 pt-3 border-t border-border flex justify-end">
                <span className="text-primary text-sm font-semibold">View Details →</span>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}

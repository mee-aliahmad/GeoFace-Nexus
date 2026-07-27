import { Calendar, Clock, CheckCircle, AlertCircle } from 'lucide-react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { useState } from 'react';

export function AttendanceHistoryScreen() {
  const [month, setMonth] = useState('May 2026');

  const records = [
    {
      id: 1,
      date: 'May 14, 2026',
      site: 'Central Plaza Shopping Mall',
      checkIn: '08:02 AM',
      checkOut: 'In Progress',
      hours: '6h 30m',
      status: 'verified',
      missedAlerts: 0,
    },
    {
      id: 2,
      date: 'May 13, 2026',
      site: 'Industrial Zone - Gate 3',
      checkIn: '07:01 AM',
      checkOut: '07:05 PM',
      hours: '12h 4m',
      status: 'verified',
      missedAlerts: 1,
    },
    {
      id: 3,
      date: 'May 12, 2026',
      site: 'Central Plaza Shopping Mall',
      checkIn: '08:03 AM',
      checkOut: '08:01 PM',
      hours: '11h 58m',
      status: 'verified',
      missedAlerts: 0,
    },
    {
      id: 4,
      date: 'May 11, 2026',
      site: 'Tech Park Office Complex',
      checkIn: '09:05 AM',
      checkOut: '06:02 PM',
      hours: '8h 57m',
      status: 'verified',
      missedAlerts: 0,
    },
    {
      id: 5,
      date: 'May 10, 2026',
      site: 'Central Plaza Shopping Mall',
      checkIn: '08:00 AM',
      checkOut: '08:10 PM',
      hours: '12h 10m',
      status: 'verified',
      missedAlerts: 2,
    },
  ];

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
            <Card key={record.id}>
              <div className="flex items-start justify-between mb-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Calendar className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">{record.date}</span>
                  </div>
                  <h3 className="font-bold text-foreground">{record.site}</h3>
                </div>
                <Badge variant="success">Verified</Badge>
              </div>

              <div className="grid grid-cols-2 gap-3 mb-3">
                <div className="bg-muted/50 rounded-lg p-2">
                  <p className="text-xs text-muted-foreground mb-0.5">Check-in</p>
                  <p className="font-semibold text-foreground text-sm">{record.checkIn}</p>
                </div>
                <div className="bg-muted/50 rounded-lg p-2">
                  <p className="text-xs text-muted-foreground mb-0.5">Check-out</p>
                  <p className="font-semibold text-foreground text-sm">{record.checkOut}</p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-border">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm font-semibold text-foreground">{record.hours}</span>
                </div>
                {record.missedAlerts > 0 ? (
                  <div className="flex items-center gap-1 text-accent">
                    <AlertCircle className="w-4 h-4" />
                    <span className="text-sm font-semibold">{record.missedAlerts} missed alert{record.missedAlerts > 1 ? 's' : ''}</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1 text-secondary">
                    <CheckCircle className="w-4 h-4" />
                    <span className="text-sm font-semibold">All alerts completed</span>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}

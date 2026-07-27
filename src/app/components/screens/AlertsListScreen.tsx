import { CheckCircle, XCircle, Clock, MapPin, Eye, User } from 'lucide-react';
import { Card } from '../ui/Card';
import { StatusBadge } from '../ui/StatusBadge';
import { useState } from 'react';

export function AlertsListScreen() {
  const [filter, setFilter] = useState<'all' | 'verified' | 'missed' | 'failed'>('all');

  const alerts = [
    { id: 1, time: '02:30 PM', status: 'verified', responseTime: '02:33 PM', date: 'Today' },
    { id: 2, time: '12:00 PM', status: 'verified', responseTime: '12:02 PM', date: 'Today' },
    { id: 3, time: '09:30 AM', status: 'verified', responseTime: '09:31 PM', date: 'Today' },
    { id: 4, time: '05:15 PM', status: 'missed', responseTime: null, date: 'Yesterday' },
    { id: 5, time: '01:45 PM', status: 'verified', responseTime: '01:47 PM', date: 'Yesterday' },
    { id: 6, time: '10:30 AM', status: 'failed', responseTime: '10:35 AM', date: 'Yesterday' },
  ];

  const filteredAlerts = filter === 'all'
    ? alerts
    : alerts.filter((a) => a.status === filter);

  return (
    <div className="h-screen w-full bg-background overflow-y-auto pb-24">
      <div className="bg-primary p-6 pb-8">
        <h1 className="text-2xl font-bold text-white mb-1">Session Alerts</h1>
        <p className="text-white/80 text-sm">Your verification history</p>
      </div>

      <div className="px-6 -mt-4">
        <div className="flex gap-2 overflow-x-auto pb-4 hide-scrollbar">
          {(['all', 'verified', 'missed', 'failed'] as const).map((f) => (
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
          {filteredAlerts.map((alert) => (
            <Card key={alert.id}>
              <div className="flex items-start justify-between mb-3">
                <div>
                  <p className="text-sm text-muted-foreground mb-1">{alert.date}</p>
                  <p className="font-semibold text-foreground">Alert at {alert.time}</p>
                </div>
                <StatusBadge status={alert.status as 'verified' | 'missed' | 'failed'} />
              </div>

              {alert.status === 'verified' && (
                <>
                  <div className="flex items-center gap-4 mb-3">
                    <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                      <Clock className="w-4 h-4" />
                      <span>Responded at {alert.responseTime}</span>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <div className="flex items-center gap-1 text-xs text-secondary bg-secondary/10 px-2 py-1 rounded">
                      <MapPin className="w-3 h-3" />
                      Location
                    </div>
                    <div className="flex items-center gap-1 text-xs text-secondary bg-secondary/10 px-2 py-1 rounded">
                      <Eye className="w-3 h-3" />
                      Liveness
                    </div>
                    <div className="flex items-center gap-1 text-xs text-secondary bg-secondary/10 px-2 py-1 rounded">
                      <User className="w-3 h-3" />
                      Face
                    </div>
                  </div>
                </>
              )}

              {alert.status === 'missed' && (
                <div className="bg-danger/10 border border-danger/20 rounded-lg p-3">
                  <p className="text-sm text-danger font-semibold">No response received</p>
                </div>
              )}

              {alert.status === 'failed' && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Clock className="w-4 h-4" />
                    <span>Attempted at {alert.responseTime}</span>
                  </div>
                  <div className="bg-danger/10 border border-danger/20 rounded-lg p-3">
                    <p className="text-sm text-danger font-semibold">Face verification failed</p>
                  </div>
                </div>
              )}
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}

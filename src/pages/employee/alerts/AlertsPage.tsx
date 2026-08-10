import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle, XCircle, Clock, MapPin, Eye, User } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useAlertStore } from '@/store/alertStore';

/** ISO timestamp -> "10:30 AM". These fields are timestamps now, so rendering
 *  them raw printed the whole ISO string. */
const clock = (value: string | null | undefined) => {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
};

const statusColors: Record<string, string> = { verified: 'bg-secondary/10 text-secondary', missed: 'bg-danger/10 text-danger', failed: 'bg-danger/10 text-danger', pending: 'bg-warning/10 text-warning' };

export default function AlertsPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const employeeId = user?.id || 'EMP001';
  const alerts = useAlertStore((s) => s.getEmployeeAlerts)(employeeId);
  const [filter, setFilter] = useState<'all' | 'verified' | 'missed' | 'failed'>('all');
  const filtered = filter === 'all' ? alerts : alerts.filter((a) => a.status === filter);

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
          {filtered.map((alert) => (
            <div key={alert.id} onClick={() => navigate(`/alerts/${alert.id}`)} className="bg-card rounded-2xl border border-border shadow-sm p-5 cursor-pointer">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <p className="text-sm text-muted-foreground mb-1">{alert.date}</p>
                  <p className="font-semibold text-foreground">Alert at {clock(alert.scheduledTime)}</p>
                </div>
                <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-full capitalize ${statusColors[alert.status] || statusColors.pending}`}>{alert.status}</span>
              </div>

              {alert.status === 'verified' && (
                <>
                  <div className="flex items-center gap-4 mb-3">
                    <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                      <Clock className="w-4 h-4" />
                      <span>Responded at {clock(alert.responseTime)}</span>
                    </div>
                  </div>
                  {/* Real per-check results rather than three hardcoded green
                      chips, so a partial failure is visible here too. */}
                  <div className="flex gap-2">
                    {([
                      ['Location', alert.locationVerified, MapPin],
                      ['Liveness', alert.livenessVerified, Eye],
                      ['Face', alert.faceVerified, User],
                    ] as const).map(([label, ok, Icon]) => (
                      <div key={label} className={`flex items-center gap-1 text-xs px-2 py-1 rounded ${ok === false ? 'text-danger bg-danger/10' : 'text-secondary bg-secondary/10'}`}>
                        <Icon className="w-3 h-3" /> {label}
                      </div>
                    ))}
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
                    <span>Attempted at {clock(alert.responseTime)}</span>
                  </div>
                  <div className="bg-danger/10 border border-danger/20 rounded-lg p-3">
                    <p className="text-sm text-danger font-semibold">Face verification failed</p>
                  </div>
                </div>
              )}
            </div>
          ))}
          {filtered.length === 0 && <div className="text-center py-12 text-muted-foreground text-sm">No alerts found</div>}
        </div>
      </div>
    </div>
  );
}

import { AlertCircle, Calendar, MapPin } from 'lucide-react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';

export function IncidentReportsScreen() {
  const incidents = [
    {
      id: 1,
      title: 'Suspicious activity near entrance',
      site: 'Central Plaza Mall',
      date: 'May 14, 2026',
      time: '02:15 PM',
      severity: 'high',
      status: 'under-review',
    },
    {
      id: 2,
      title: 'Equipment malfunction',
      site: 'Tech Park Office',
      date: 'May 12, 2026',
      time: '11:30 AM',
      severity: 'medium',
      status: 'resolved',
    },
    {
      id: 3,
      title: 'Minor altercation between visitors',
      site: 'Central Plaza Mall',
      date: 'May 10, 2026',
      time: '04:45 PM',
      severity: 'low',
      status: 'resolved',
    },
    {
      id: 4,
      title: 'Fire alarm system test failure',
      site: 'Industrial Zone',
      date: 'May 8, 2026',
      time: '09:00 AM',
      severity: 'critical',
      status: 'resolved',
    },
  ];

  const getSeverityBadge = (severity: string) => {
    const map: Record<string, 'info' | 'warning' | 'danger'> = {
      low: 'info',
      medium: 'warning',
      high: 'danger',
      critical: 'danger',
    };
    return map[severity] || 'info';
  };

  const getStatusBadge = (status: string) => {
    return status === 'resolved' ? 'success' : 'warning';
  };

  return (
    <div className="h-screen w-full bg-background overflow-y-auto pb-24">
      <div className="bg-primary p-6 pb-8">
        <h1 className="text-2xl font-bold text-white mb-1">Incident Reports</h1>
        <p className="text-white/80 text-sm">Your submitted reports</p>
      </div>

      <div className="px-6 space-y-3 -mt-4 pb-6">
        {incidents.map((incident) => (
          <Card key={incident.id}>
            <div className="flex items-start justify-between mb-3">
              <h3 className="font-bold text-foreground flex-1 pr-2">{incident.title}</h3>
              <Badge variant={getSeverityBadge(incident.severity)}>
                {incident.severity.charAt(0).toUpperCase() + incident.severity.slice(1)}
              </Badge>
            </div>

            <div className="space-y-2 mb-3">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <MapPin className="w-4 h-4" />
                <span>{incident.site}</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Calendar className="w-4 h-4" />
                <span>{incident.date} at {incident.time}</span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-border">
              <span className="text-sm text-muted-foreground">Status</span>
              <Badge variant={getStatusBadge(incident.status)}>
                {incident.status === 'resolved' ? 'Resolved' : 'Under Review'}
              </Badge>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

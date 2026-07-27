import { useNavigate } from 'react-router-dom';
import { AlertCircle, Calendar, MapPin, Plus } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useIncidentStore } from '@/store/incidentStore';

const severityBadge: Record<string, string> = { low: 'bg-info/10 text-info', medium: 'bg-warning/10 text-warning', high: 'bg-danger/10 text-danger', critical: 'bg-danger/10 text-danger' };
const statusBadge: Record<string, string> = { resolved: 'bg-secondary/10 text-secondary', 'under-review': 'bg-warning/10 text-warning', investigating: 'bg-warning/10 text-warning', reported: 'bg-info/10 text-info' };

export default function IncidentsPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const employeeId = user?.id || 'EMP001';
  const incidents = useIncidentStore((s) => s.getEmployeeIncidents)(employeeId);

  return (
    <div className="h-screen w-full bg-background overflow-y-auto pb-24">
      <div className="bg-primary p-6 pb-8">
        <h1 className="text-2xl font-bold text-white mb-1">Incident Reports</h1>
        <p className="text-white/80 text-sm">Your submitted reports</p>
      </div>

      <div className="px-6 space-y-3 -mt-4 pb-6">
        <button onClick={() => navigate('/incidents/new')} className="w-full py-3 bg-primary text-primary-foreground rounded-xl font-semibold hover:bg-primary/90 transition-colors flex items-center justify-center gap-2">
          <Plus className="w-4 h-4" /> Report New Incident
        </button>

        {incidents.map((incident) => (
          <div key={incident.id} className="bg-card rounded-2xl border border-border shadow-sm p-5">
            <div className="flex items-start justify-between mb-3">
              <h3 className="font-bold text-foreground flex-1 pr-2">{incident.title}</h3>
              <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-full capitalize ${severityBadge[incident.severity] || severityBadge.low}`}>
                {incident.severity.charAt(0).toUpperCase() + incident.severity.slice(1)}
              </span>
            </div>

            <div className="space-y-2 mb-3">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <MapPin className="w-4 h-4" />
                <span>{incident.siteName}</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Calendar className="w-4 h-4" />
                <span>{incident.date} at {incident.time}</span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-border">
              <span className="text-sm text-muted-foreground">Status</span>
              <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-full capitalize ${statusBadge[incident.status] || statusBadge.reported}`}>
                {incident.status === 'resolved' ? 'Resolved' : incident.status === 'under-review' ? 'Under Review' : incident.status}
              </span>
            </div>
          </div>
        ))}
        {incidents.length === 0 && <div className="text-center py-12 text-muted-foreground text-sm">No incident reports</div>}
      </div>
    </div>
  );
}

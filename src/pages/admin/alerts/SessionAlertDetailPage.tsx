import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, User, MapPin, Clock, Bell, CheckCircle,
  XCircle, AlertTriangle, Timer, Camera, Navigation, Shield,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useAlertStore } from '@/store/alertStore';

const statusStyles: Record<string, string> = {
  verified: 'bg-green-50 text-green-600',
  pending: 'bg-amber-50 text-amber-600',
  missed: 'bg-red-50 text-red-500',
  failed: 'bg-red-50 text-red-500',
};

const statusConfig: Record<string, { icon: ReactNode; bg: string; border: string; label: string; desc: string }> = {
  verified: { icon: <CheckCircle className="w-5 h-5 text-green-600" />, bg: 'bg-green-50', border: 'border-green-200', label: 'Alert Verified', desc: 'Employee responded in time with all verifications passed.' },
  missed: { icon: <XCircle className="w-5 h-5 text-red-600" />, bg: 'bg-red-50', border: 'border-red-200', label: 'Alert Missed', desc: 'Employee did not respond within the response deadline.' },
  failed: { icon: <AlertTriangle className="w-5 h-5 text-amber-600" />, bg: 'bg-amber-50', border: 'border-amber-200', label: 'Verification Failed', desc: 'Employee responded but one or more verifications failed.' },
  pending: { icon: <Timer className="w-5 h-5 text-blue-600" />, bg: 'bg-blue-50', border: 'border-blue-200', label: 'Awaiting Response', desc: 'Alert is active — employee has not yet responded.' },
};

const time = (v: string | null | undefined) => {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime())
    ? null
    : d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
};

/** "4 min 12 sec" between two timestamps — the mock had this pre-baked as a
 *  string; here it is derived from the real scheduled/responded times. */
function duration(from: string | null | undefined, to: string | null | undefined) {
  if (!from || !to) return null;
  const seconds = Math.round((new Date(to).getTime() - new Date(from).getTime()) / 1000);
  if (!Number.isFinite(seconds) || seconds < 0) return null;
  return `${Math.floor(seconds / 60)} min ${String(seconds % 60).padStart(2, '0')} sec`;
}

/** One row of the Verification Results panel. `value` is tri-state: null means
 *  the check never ran, so it renders greyed rather than as a failure. */
function VerifRow({
  label, icon, value, failLabel, failDesc,
}: { label: string; icon: ReactNode; value: boolean | null | undefined; failLabel: string; failDesc: string }) {
  const empty = value === null || value === undefined;
  const passed = value === true;

  return (
    <div className={`flex items-center gap-4 p-4 rounded-xl border ${empty ? 'bg-gray-50 border-gray-200' : passed ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${empty ? 'bg-gray-100 text-gray-400' : passed ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'}`}>
        {icon}
      </div>
      <div className="flex-1">
        <p className="text-sm font-medium text-gray-900">{label}</p>
        <p className="text-xs text-gray-500 mt-0.5">
          {empty ? 'No data — employee did not respond' : passed ? 'Verification passed successfully' : failDesc}
        </p>
      </div>
      {empty ? (
        <span className="text-gray-400 text-sm">—</span>
      ) : (
        <span className={`px-2.5 py-1 text-[11px] font-semibold rounded-full ${passed ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-500'}`}>
          {passed ? 'Verified' : failLabel}
        </span>
      )}
    </div>
  );
}

export default function SessionAlertDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const alert = useAlertStore((s) => s.alerts.find((a) => a.id === id));

  if (!alert) return <div className="p-6 text-center text-gray-400">Alert not found</div>;

  const cfg = statusConfig[alert.status] ?? statusConfig.pending;
  const scheduled = time(alert.scheduledTime);
  const deadline = time(alert.responseDeadline);
  const responded = time(alert.responseTime);
  const responseTime = duration(alert.scheduledTime, alert.responseTime);
  // Late is measured against the deadline, not the schedule.
  const isLate = Boolean(
    alert.responseTime && alert.responseDeadline &&
    new Date(alert.responseTime) > new Date(alert.responseDeadline),
  );
  const windowMinutes = duration(alert.scheduledTime, alert.responseDeadline);

  return (
    <div className="max-w-4xl space-y-5">
      <button onClick={() => navigate('/admin/alerts')}
        className="text-gray-500 flex items-center gap-1 text-sm hover:text-gray-900">
        <ArrowLeft className="w-4 h-4" /> Back to Session Alerts
      </button>

      {/* Status banner */}
      <div className={`flex items-start gap-4 p-5 rounded-xl border ${cfg.bg} ${cfg.border}`}>
        <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${cfg.bg} border ${cfg.border} flex-shrink-0`}>
          {cfg.icon}
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-1">
            <h2 className="text-lg font-bold text-gray-900">{cfg.label}</h2>
            <span className={`px-2.5 py-1 text-[11px] font-semibold rounded-full capitalize ${statusStyles[alert.status]}`}>
              {alert.status}
            </span>
            <span className="font-mono text-xs text-gray-500 bg-white/70 px-2 py-0.5 rounded border border-gray-200">
              {alert.alertCode ?? '-'}
            </span>
          </div>
          <p className="text-sm text-gray-600">{cfg.desc}</p>
        </div>
        {responseTime && (
          <div className="text-right flex-shrink-0">
            <p className="text-xs text-gray-500">Response Time</p>
            <p className={`text-base font-bold mt-0.5 ${isLate ? 'text-amber-600' : 'text-green-600'}`}>
              {responseTime}{isLate ? ' (Late)' : ''}
            </p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-3 gap-5">
        {/* Employee */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
            <User className="w-4 h-4 text-gray-400" /> Employee
          </h3>
          <div className="flex flex-col items-center gap-2 mb-4">
            <div className="w-14 h-14 rounded-full bg-[#1E3A8A]/10 flex items-center justify-center text-[#1E3A8A] text-xl font-bold">
              {alert.employeeName?.[0] ?? '?'}
            </div>
            <p className="font-semibold text-gray-900 text-center">{alert.employeeName}</p>
            <p className="text-xs text-gray-500">{alert.employeeCode ?? '-'}</p>
            <p className="text-xs text-gray-500">{alert.designation ?? '-'}</p>
          </div>
          <div className="space-y-2 text-xs border-t border-gray-100 pt-3">
            <div className="flex justify-between">
              <span className="text-gray-500">Phone</span>
              <span className="font-medium text-gray-900">{alert.phone ?? '-'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Shift</span>
              <span className="font-medium text-gray-900">{alert.shiftCode ?? '-'}</span>
            </div>
          </div>
        </div>

        {/* Site */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
            <MapPin className="w-4 h-4 text-gray-400" /> Site
          </h3>
          <div className="space-y-2 text-xs">
            <div>
              <p className="text-gray-500">Site Name</p>
              <p className="font-semibold text-gray-900 mt-0.5">{alert.siteName ?? '-'}</p>
            </div>
            <div>
              <p className="text-gray-500">Address</p>
              <p className="font-medium text-gray-900 mt-0.5">{alert.siteAddress ?? '-'}</p>
            </div>
            <div className="flex justify-between pt-1 border-t border-gray-100">
              <span className="text-gray-500">Geofence Radius</span>
              <span className="font-medium text-gray-900">{alert.siteRadius != null ? `${alert.siteRadius}m` : '-'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Coordinates</span>
              <span className="font-mono text-gray-700">
                {alert.siteLatitude != null && alert.siteLongitude != null
                  ? `${alert.siteLatitude.toFixed(4)}, ${alert.siteLongitude.toFixed(4)}`
                  : '-'}
              </span>
            </div>
          </div>
        </div>

        {/* Timing */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
            <Clock className="w-4 h-4 text-gray-400" /> Alert Timing
          </h3>
          <div className="space-y-3">
            {[
              { label: 'Date', value: alert.date, color: 'text-gray-900' },
              { label: 'Scheduled At', value: scheduled ?? '—', color: 'text-blue-600' },
              { label: 'Response Deadline', value: deadline ?? '—', color: 'text-amber-600' },
              {
                label: 'Responded At',
                value: responded ?? '—',
                color: !responded ? 'text-gray-400' : isLate ? 'text-red-600' : 'text-green-600',
              },
            ].map((row) => (
              <div key={row.label} className="flex justify-between items-center text-xs">
                <span className="text-gray-500">{row.label}</span>
                <span className={`font-semibold ${row.color}`}>{row.value}</span>
              </div>
            ))}
            <div className="pt-2 border-t border-gray-100">
              <div className="flex justify-between items-center text-xs">
                <span className="text-gray-500">Response Window</span>
                {/* Derived from the real deadline rather than hardcoded. */}
                <span className="font-semibold text-gray-900">{windowMinutes ?? '—'}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Verification Results */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <Shield className="w-4 h-4 text-gray-500" /> Verification Results
        </h3>
        <div className="space-y-3">
          <VerifRow label="Location Verification" icon={<Navigation className="w-5 h-5" />}
            value={alert.locationVerified} failLabel="Outside Geofence"
            failDesc="Employee was outside the site geofence" />
          <VerifRow label="Face Recognition" icon={<Camera className="w-5 h-5" />}
            value={alert.faceVerified} failLabel="Face Not Matched"
            failDesc="Face did not match enrolled data" />
          <VerifRow label="Liveness Detection" icon={<User className="w-5 h-5" />}
            value={alert.livenessVerified} failLabel="Liveness Failed"
            failDesc="Liveness detection failed" />
        </div>
      </div>

      {/* Timeline */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="font-semibold text-gray-900 mb-5 flex items-center gap-2">
          <Bell className="w-4 h-4 text-gray-500" /> Alert Timeline
        </h3>
        <div className="relative">
          <div className="absolute left-4 top-0 bottom-0 w-px bg-gray-200" />
          <div className="space-y-5">
            <div className="flex gap-4 relative">
              <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0 z-10">
                <Bell className="w-4 h-4 text-blue-600" />
              </div>
              <div className="flex-1 pt-1">
                <div className="flex items-center gap-3">
                  <p className="text-sm font-semibold text-gray-900">Alert Sent</p>
                  <span className="text-xs text-gray-400">{scheduled ?? '—'}</span>
                </div>
                <p className="text-xs text-gray-500 mt-0.5">System sent session alert to employee's mobile app.</p>
              </div>
            </div>

            <div className="flex gap-4 relative">
              <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0 z-10">
                <Timer className="w-4 h-4 text-amber-600" />
              </div>
              <div className="flex-1 pt-1">
                <div className="flex items-center gap-3">
                  <p className="text-sm font-semibold text-gray-900">Response Deadline</p>
                  <span className="text-xs text-gray-400">{deadline ?? '—'}</span>
                </div>
                <p className="text-xs text-gray-500 mt-0.5">Employee must respond before this time.</p>
              </div>
            </div>

            {responded ? (
              <div className="flex gap-4 relative">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 z-10 ${alert.status === 'verified' ? 'bg-green-100' : 'bg-red-100'}`}>
                  {alert.status === 'verified'
                    ? <CheckCircle className="w-4 h-4 text-green-600" />
                    : <AlertTriangle className="w-4 h-4 text-red-600" />}
                </div>
                <div className="flex-1 pt-1">
                  <div className="flex items-center gap-3 flex-wrap">
                    <p className="text-sm font-semibold text-gray-900">Employee Responded</p>
                    <span className="text-xs text-gray-400">{responded}</span>
                    {responseTime && (
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${isLate ? 'bg-amber-100 text-amber-700' : 'bg-green-100 text-green-700'}`}>
                        {responseTime}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {alert.status === 'verified'
                      ? 'All verifications passed. Alert closed successfully.'
                      : 'Employee responded but verification checks failed.'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex gap-4 relative">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 z-10 ${alert.status === 'pending' ? 'bg-blue-100' : 'bg-red-100'}`}>
                  {alert.status === 'pending'
                    ? <Timer className="w-4 h-4 text-blue-600" />
                    : <XCircle className="w-4 h-4 text-red-600" />}
                </div>
                <div className="flex-1 pt-1">
                  <p className="text-sm font-semibold text-gray-900">
                    {alert.status === 'pending' ? 'Awaiting Response' : 'No Response Received'}
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {alert.status === 'pending'
                      ? 'Alert is currently active — waiting for employee to respond.'
                      : 'Employee did not respond within the response window. Alert marked as Missed.'}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {alert.message && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <h3 className="font-semibold text-gray-900 mb-2">Notes</h3>
          <p className="text-sm text-gray-600">{alert.message}</p>
        </div>
      )}
    </div>
  );
}

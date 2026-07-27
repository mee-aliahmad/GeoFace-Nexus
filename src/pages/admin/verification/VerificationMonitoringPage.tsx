import { Shield, CheckCircle, XCircle, AlertTriangle, Clock } from 'lucide-react';
import { useVerificationStore } from '@/features/verification';
import { useAlertStore } from '@/store/alertStore';
import { useAttendanceStore } from '@/store/attendanceStore';

export default function VerificationMonitoringPage() {
  const { history } = useVerificationStore();
  const alerts = useAlertStore((s) => s.alerts);
  const records = useAttendanceStore((s) => s.records);

  const locationPass = records.filter((r) => r.locationVerified).length;
  const facePass = records.filter((r) => r.faceVerified).length;
  const livenessPass = records.filter((r) => r.livenessVerified).length;
  const totalChecks = Math.max(records.length, 1);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-4">
        {[
          { icon: Shield, label: 'Total Verifications', value: records.length + history.length, color: 'text-blue-600', bg: 'bg-blue-50' },
          { icon: CheckCircle, label: 'Location Pass Rate', value: `${Math.round((locationPass / totalChecks) * 100)}%`, color: 'text-green-600', bg: 'bg-green-50' },
          { icon: CheckCircle, label: 'Face Pass Rate', value: `${Math.round((facePass / totalChecks) * 100)}%`, color: 'text-emerald-600', bg: 'bg-emerald-50' },
          { icon: CheckCircle, label: 'Liveness Pass Rate', value: `${Math.round((livenessPass / totalChecks) * 100)}%`, color: 'text-teal-600', bg: 'bg-teal-50' },
        ].map(({ icon: Icon, label, value, color, bg }) => (
          <div key={label} className="bg-white rounded-xl border border-gray-200 shadow-sm p-4"><div className={`w-9 h-9 rounded-lg ${bg} flex items-center justify-center mb-2`}><Icon className={`w-4.5 h-4.5 ${color}`} /></div><p className="text-2xl font-bold text-gray-900">{value}</p><p className="text-xs text-gray-500">{label}</p></div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <h3 className="font-semibold text-gray-900 mb-4">Verification Failures</h3>
          <div className="space-y-3">
            {records.filter((r) => !r.locationVerified || !r.faceVerified || !r.livenessVerified).slice(0, 5).map((r) => (
              <div key={r.id} className="flex items-center gap-3 p-3 bg-red-50 rounded-lg">
                <XCircle className="w-5 h-5 text-red-500" />
                <div className="flex-1"><p className="text-sm font-medium text-gray-900">{r.employeeName}</p><p className="text-xs text-gray-500">{r.siteName} · {r.date}</p></div>
                <div className="flex items-center gap-2">{!r.locationVerified && <span className="text-[10px] px-1.5 py-0.5 bg-red-100 text-red-600 rounded">GPS</span>}{!r.faceVerified && <span className="text-[10px] px-1.5 py-0.5 bg-red-100 text-red-600 rounded">Face</span>}{!r.livenessVerified && <span className="text-[10px] px-1.5 py-0.5 bg-red-100 text-red-600 rounded">Liveness</span>}</div>
              </div>
            ))}
            {records.filter((r) => !r.locationVerified || !r.faceVerified || !r.livenessVerified).length === 0 && <p className="text-sm text-gray-400 text-center py-6">No verification failures</p>}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <h3 className="font-semibold text-gray-900 mb-4">Alert Response Overview</h3>
          <div className="space-y-3">
            {[
              { label: 'Verified', count: alerts.filter((a) => a.status === 'verified').length, icon: CheckCircle, color: 'text-green-600', bg: 'bg-green-50' },
              { label: 'Pending', count: alerts.filter((a) => a.status === 'pending').length, icon: Clock, color: 'text-amber-600', bg: 'bg-amber-50' },
              { label: 'Missed', count: alerts.filter((a) => a.status === 'missed').length, icon: AlertTriangle, color: 'text-red-600', bg: 'bg-red-50' },
              { label: 'Failed', count: alerts.filter((a) => a.status === 'failed').length, icon: XCircle, color: 'text-orange-600', bg: 'bg-orange-50' },
            ].map(({ label, count, icon: Icon, color, bg }) => (
              <div key={label} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center gap-3"><div className={`w-8 h-8 rounded-lg ${bg} flex items-center justify-center`}><Icon className={`w-4 h-4 ${color}`} /></div><span className="text-sm font-medium text-gray-900">{label}</span></div>
                <span className="text-lg font-bold text-gray-900">{count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5" />
        <div><p className="text-sm font-semibold text-amber-800">Module Notice</p><p className="text-xs text-amber-700 mt-1">Face recognition, liveness detection, and geofencing modules are using <strong>simulated verification</strong> for this prototype. In production, these will connect to real AI/ML services.</p></div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { useAlertStore } from '@/store/alertStore';
import { Download, Eye, Bell } from 'lucide-react';
import { exportToCSV } from '@/utils/csvExport';

const statusBadge: Record<string, string> = { verified: 'bg-green-50 text-green-600', pending: 'bg-amber-50 text-amber-600', missed: 'bg-red-50 text-red-500', failed: 'bg-orange-50 text-orange-600' };

export default function SessionAlertsPage() {
  const alerts = useAlertStore((s) => s.alerts);
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const filtered = alerts.filter((a) => (!statusFilter || a.status === statusFilter) && (!dateFilter || a.date === dateFilter));

  return (
    <div>
      <div className="grid grid-cols-4 gap-4 mb-6">
        {[{ label: 'Verified', value: alerts.filter((a) => a.status === 'verified').length, color: 'text-green-600', bg: 'bg-green-50' }, { label: 'Pending', value: alerts.filter((a) => a.status === 'pending').length, color: 'text-amber-600', bg: 'bg-amber-50' }, { label: 'Missed', value: alerts.filter((a) => a.status === 'missed').length, color: 'text-red-600', bg: 'bg-red-50' }, { label: 'Failed', value: alerts.filter((a) => a.status === 'failed').length, color: 'text-orange-600', bg: 'bg-orange-50' }].map((s) => (
          <div key={s.label} className="bg-white rounded-xl border border-gray-200 shadow-sm p-4"><div className={`w-9 h-9 rounded-lg ${s.bg} flex items-center justify-center mb-2`}><Bell className={`w-4.5 h-4.5 ${s.color}`} /></div><p className="text-2xl font-bold text-gray-900">{s.value}</p><p className="text-xs text-gray-500">{s.label}</p></div>
        ))}
      </div>
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-100 flex gap-3 justify-between">
          <div className="flex gap-3"><input type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} className="px-3 py-2 border border-gray-200 rounded-lg text-sm" /><select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white"><option value="">All Status</option>{['verified', 'pending', 'missed', 'failed'].map((s) => <option key={s} value={s}>{s}</option>)}</select></div>
          <button onClick={() => exportToCSV(filtered as any, 'session_alerts', [{ key: 'date', label: 'Date' }, { key: 'employeeName', label: 'Employee' }, { key: 'siteName', label: 'Site' }, { key: 'scheduledTime', label: 'Scheduled' }, { key: 'responseTime', label: 'Response' }, { key: 'status', label: 'Status' }])} className="px-3 py-2 border border-gray-200 rounded-lg text-sm text-gray-600 flex items-center gap-2 hover:bg-gray-50"><Download className="w-4 h-4" />Export</button>
        </div>
        <div className="overflow-x-auto"><table className="w-full"><thead><tr className="bg-gray-50 text-xs text-gray-500 uppercase border-b border-gray-100">{['Date', 'Employee', 'Site', 'Scheduled', 'Deadline', 'Response', 'Location', 'Face', 'Status'].map((h) => <th key={h} className="px-4 py-3 text-left font-medium">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-gray-100">{filtered.map((a) => (
            <tr key={a.id} className="text-sm hover:bg-gray-50"><td className="px-4 py-3 text-gray-600">{a.date}</td><td className="px-4 py-3 font-medium text-gray-900">{a.employeeName}</td><td className="px-4 py-3 text-gray-600">{a.siteName}</td><td className="px-4 py-3 text-gray-600">{a.scheduledTime}</td><td className="px-4 py-3 text-gray-600">{a.responseDeadline}</td><td className="px-4 py-3 text-gray-600">{a.responseTime || '—'}</td><td className="px-4 py-3">{a.locationVerified ? '✓' : '✗'}</td><td className="px-4 py-3">{a.faceVerified ? '✓' : '✗'}</td><td className="px-4 py-3"><span className={`px-2 py-0.5 text-[10px] font-semibold rounded capitalize ${statusBadge[a.status]}`}>{a.status}</span></td></tr>
          ))}</tbody></table></div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { useAttendanceStore } from '@/store/attendanceStore';
import { Download, CheckCircle, XCircle } from 'lucide-react';
import { exportToCSV } from '@/utils/csvExport';

const statusBadge: Record<string, string> = { present: 'bg-green-50 text-green-600', late: 'bg-amber-50 text-amber-600', absent: 'bg-red-50 text-red-500', 'on-leave': 'bg-blue-50 text-blue-600' };

export default function AttendanceMonitoringPage() {
  const records = useAttendanceStore((s) => s.records);
  const [dateFilter, setDateFilter] = useState(new Date().toISOString().split('T')[0]);
  const [statusFilter, setStatusFilter] = useState('');
  const filtered = records.filter((r) => (!dateFilter || r.date === dateFilter) && (!statusFilter || r.status === statusFilter));

  const handleExport = () => exportToCSV(filtered as any, 'attendance', [{ key: 'date', label: 'Date' }, { key: 'employeeName', label: 'Employee' }, { key: 'siteName', label: 'Site' }, { key: 'checkInTime', label: 'Check In' }, { key: 'checkOutTime', label: 'Check Out' }, { key: 'totalHours', label: 'Hours' }, { key: 'status', label: 'Status' }]);

  return (
    <div>
      <div className="flex items-center justify-between mb-6"><p className="text-sm text-gray-500">{filtered.length} records</p><button onClick={handleExport} className="px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 flex items-center gap-2 hover:bg-gray-50"><Download className="w-4 h-4" />Export CSV</button></div>
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-100 flex gap-3"><input type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} className="px-3 py-2 border border-gray-200 rounded-lg text-sm" /><select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white"><option value="">All Status</option>{['present', 'late', 'absent', 'on-leave'].map((s) => <option key={s} value={s}>{s}</option>)}</select></div>
        <div className="overflow-x-auto"><table className="w-full"><thead><tr className="bg-gray-50 text-xs text-gray-500 uppercase border-b border-gray-100">{['Employee', 'Site', 'Check In', 'Check Out', 'Hours', 'Location', 'Face', 'Liveness', 'Status'].map((h) => <th key={h} className="px-4 py-3 text-left font-medium">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-gray-100">{filtered.map((r) => (
            <tr key={r.id} className="text-sm hover:bg-gray-50"><td className="px-4 py-3 font-medium text-gray-900">{r.employeeName}</td><td className="px-4 py-3 text-gray-600">{r.siteName}</td><td className="px-4 py-3 text-gray-600">{r.checkInTime || '—'}</td><td className="px-4 py-3 text-gray-600">{r.checkOutTime || '—'}</td><td className="px-4 py-3 text-gray-900">{r.totalHours ?? '—'}</td>
              {[r.locationVerified, r.faceVerified, r.livenessVerified].map((v, i) => <td key={i} className="px-4 py-3">{v ? <CheckCircle className="w-4 h-4 text-green-500" /> : <XCircle className="w-4 h-4 text-red-400" />}</td>)}
              <td className="px-4 py-3"><span className={`px-2 py-0.5 text-[10px] font-semibold rounded capitalize ${statusBadge[r.status]}`}>{r.status}</span></td></tr>
          ))}</tbody></table></div>
      </div>
    </div>
  );
}

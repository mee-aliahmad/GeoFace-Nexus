import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye } from 'lucide-react';
import { useAttendanceStore } from '@/store/attendanceStore';
import { attendanceStatusStyles, VerifBadge } from './attendanceDisplay';

export default function AttendanceMonitoringPage() {
  const navigate = useNavigate();
  const records = useAttendanceStore((s) => s.records);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Coalesced: employeeName is nullable in the API schema.
  const matches = (value: string | undefined | null, needle: string) =>
    (value ?? '').toLowerCase().includes(needle);

  const filtered = records.filter((r) => {
    if (statusFilter && r.status !== statusFilter) return false;
    if (dateFrom && r.date < dateFrom) return false;
    if (dateTo && r.date > dateTo) return false;
    if (!search.trim()) return true;
    return matches(r.employeeName, search.trim().toLowerCase());
  });

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <p className="text-sm text-gray-500">{records.length} attendance records</p>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-100 flex flex-wrap items-center gap-3">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search employee..."
            className="px-3 py-2 border border-gray-200 rounded-lg text-sm w-64 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <span>From</span>
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)}
              className="px-3 py-2 border border-gray-200 rounded-lg text-sm" />
            <span>To</span>
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)}
              className="px-3 py-2 border border-gray-200 rounded-lg text-sm" />
          </div>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white">
            <option value="">All Status</option>
            <option value="present">Present</option>
            <option value="absent">Absent</option>
            <option value="late">Late</option>
            <option value="completed">Completed</option>
            <option value="failed">Failed</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 text-xs text-gray-500 uppercase border-b border-gray-100">
                {['Employee', 'ID', 'Site', 'Date', 'Check-In', 'Check-Out', 'Hours',
                  'Location', 'Face', 'Liveness', 'Status', ''].map((h, i) => (
                  <th key={i} className="px-3 py-3 text-left font-medium whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((r) => (
                <tr key={r.id} className="text-sm hover:bg-gray-50">
                  <td className="px-3 py-3 font-medium text-gray-900 whitespace-nowrap">{r.employeeName}</td>
                  <td className="px-3 py-3 font-mono text-xs text-gray-500">{r.employeeCode ?? '-'}</td>
                  <td className="px-3 py-3 text-gray-600 whitespace-nowrap">{r.siteName ?? '-'}</td>
                  <td className="px-3 py-3 text-gray-600">{r.date}</td>
                  <td className="px-3 py-3 text-gray-600">{r.checkInTime ?? <span className="text-gray-300">—</span>}</td>
                  <td className="px-3 py-3 text-gray-600">{r.checkOutTime ?? <span className="text-gray-300">—</span>}</td>
                  <td className="px-3 py-3 text-gray-600">{r.totalHours != null ? `${r.totalHours}` : <span className="text-gray-300">—</span>}</td>
                  <td className="px-3 py-3"><VerifBadge value={r.locationVerified} failLabel="Outside Geofence" /></td>
                  <td className="px-3 py-3"><VerifBadge value={r.faceVerified} failLabel="Face Not Matched" /></td>
                  <td className="px-3 py-3"><VerifBadge value={r.livenessVerified} failLabel="Liveness Failed" /></td>
                  <td className="px-3 py-3">
                    <span className={`px-2.5 py-1 text-[11px] font-semibold rounded-full border capitalize ${attendanceStatusStyles[r.status] ?? ''}`}>
                      {r.status}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <button onClick={() => navigate(`/admin/attendance/${r.id}`)} title="View"
                      className="p-1.5 rounded-lg hover:bg-blue-50 text-gray-500 hover:text-blue-600">
                      <Eye className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={12} className="px-4 py-10 text-center text-sm text-gray-400">No attendance matches your filters</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

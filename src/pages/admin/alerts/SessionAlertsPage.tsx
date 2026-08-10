import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, Send } from 'lucide-react';
import { useAlertStore } from '@/store/alertStore';

const statusStyles: Record<string, string> = {
  verified: 'bg-green-50 text-green-600',
  pending: 'bg-amber-50 text-amber-600',
  missed: 'bg-red-50 text-red-500',
  failed: 'bg-red-50 text-red-500',
};

/** Renders one of the three per-check columns.
 *  Tri-state: null means the check never ran, so the cell shows an em dash
 *  rather than implying a pass or a failure. */
function CheckCell({ value, failLabel }: { value: boolean | null | undefined; failLabel: string }) {
  if (value === null || value === undefined) {
    return <span className="text-gray-300">—</span>;
  }
  return value ? (
    <span className="px-2.5 py-1 text-[11px] font-semibold rounded-full bg-green-50 text-green-600">Verified</span>
  ) : (
    <span className="px-2.5 py-1 text-[11px] font-semibold rounded-full bg-red-50 text-red-500">{failLabel}</span>
  );
}

/** "10:34 AM", or an em dash when there is no timestamp. */
function clock(value: string | null | undefined) {
  if (!value) return <span className="text-gray-300">—</span>;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return <span className="text-gray-300">—</span>;
  return <>{d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</>;
}

export default function SessionAlertsPage() {
  const navigate = useNavigate();
  const alerts = useAlertStore((s) => s.alerts);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Coalesced: employeeName and siteName are nullable in the API schema.
  const matches = (value: string | undefined | null, needle: string) =>
    (value ?? '').toLowerCase().includes(needle);

  const filtered = alerts.filter((a) => {
    if (statusFilter && a.status !== statusFilter) return false;
    if (dateFrom && (a.date ?? '') < dateFrom) return false;
    if (dateTo && (a.date ?? '') > dateTo) return false;
    if (!search.trim()) return true;
    const needle = search.trim().toLowerCase();
    return matches(a.employeeName, needle) || matches(a.siteName, needle);
  });

  const today = new Date().toISOString().split('T')[0];
  const todayCount = alerts.filter((a) => a.date === today).length;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <p className="text-sm text-gray-500">{todayCount} total alerts today</p>
        <button className="px-4 py-2.5 bg-green-600 text-white rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-green-700">
          <Send className="w-4 h-4" />Send Manual Alert
        </button>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-100 flex flex-wrap items-center gap-3">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search employee or site..."
            className="px-3 py-2.5 border border-gray-200 rounded-lg text-sm flex-1 min-w-64 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <div className="flex items-center gap-2">
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)}
              className="px-3 py-2.5 border border-gray-200 rounded-lg text-sm" />
            <span className="text-gray-400">–</span>
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)}
              className="px-3 py-2.5 border border-gray-200 rounded-lg text-sm" />
          </div>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2.5 border border-gray-200 rounded-lg text-sm bg-white">
            <option value="">All Status</option>
            <option value="verified">Verified</option>
            <option value="pending">Pending</option>
            <option value="missed">Missed</option>
            <option value="failed">Failed</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 text-xs text-gray-500 uppercase border-b border-gray-100">
                {['Alert ID', 'Employee', 'Site', 'Scheduled', 'Deadline', 'Responded', 'Status', 'Location', 'Face', 'Liveness', ''].map((h) => (
                  <th key={h} className="px-4 py-3 text-left font-medium tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((a) => (
                <tr key={a.id} className="text-sm hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-4 font-mono text-xs text-gray-500">{a.alertCode ?? '-'}</td>
                  <td className="px-4 py-4 font-bold text-gray-900">{a.employeeName}</td>
                  <td className="px-4 py-4 text-gray-600">{a.siteName ?? '-'}</td>
                  <td className="px-4 py-4 text-gray-600">{clock(a.scheduledTime)}</td>
                  <td className="px-4 py-4 text-gray-600">{clock(a.responseDeadline)}</td>
                  <td className="px-4 py-4 text-gray-600">{clock(a.responseTime)}</td>
                  <td className="px-4 py-4">
                    <span className={`px-2.5 py-1 text-[11px] font-semibold rounded-full capitalize ${statusStyles[a.status]}`}>
                      {a.status}
                    </span>
                  </td>
                  <td className="px-4 py-4"><CheckCell value={a.locationVerified} failLabel="Outside Geofence" /></td>
                  <td className="px-4 py-4"><CheckCell value={a.faceVerified} failLabel="Face Not Matched" /></td>
                  <td className="px-4 py-4"><CheckCell value={a.livenessVerified} failLabel="Liveness Failed" /></td>
                  <td className="px-4 py-4">
                    <button onClick={() => navigate(`/admin/alerts/${a.id}`)} title="View" className="text-gray-400 hover:text-blue-600 transition-colors">
                      <Eye className="w-[18px] h-[18px]" />
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={11} className="px-4 py-10 text-center text-sm text-gray-400">No alerts match your filters</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

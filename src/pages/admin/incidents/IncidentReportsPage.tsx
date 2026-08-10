import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye } from 'lucide-react';
import { useIncidentStore } from '@/store/incidentStore';
import { severityStyles, incidentStatusStyles, incidentStatusLabels } from './incidentDisplay';

export default function IncidentReportsPage() {
  const navigate = useNavigate();
  const incidents = useIncidentStore((s) => s.incidents);

  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Coalesced: employeeName and siteName are nullable in the API schema.
  const matches = (value: string | undefined | null, needle: string) =>
    (value ?? '').toLowerCase().includes(needle);

  const filtered = incidents.filter((i) => {
    if (severityFilter && i.severity !== severityFilter) return false;
    if (statusFilter && i.status !== statusFilter) return false;
    if (dateFrom && i.date < dateFrom) return false;
    if (dateTo && i.date > dateTo) return false;
    if (!search.trim()) return true;
    const needle = search.trim().toLowerCase();
    return matches(i.title, needle) || matches(i.employeeName, needle);
  });

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <p className="text-sm text-gray-500">
          {incidents.length} total · {incidents.filter((i) => i.status !== 'resolved').length} open
        </p>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-100 flex flex-wrap items-center gap-3">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search incidents..."
            className="px-3 py-2 border border-gray-200 rounded-lg text-sm w-64 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <select value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)}
            className="px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white">
            <option value="">All Severity</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white">
            <option value="">All Status</option>
            <option value="submitted">Submitted</option>
            <option value="under-review">Under Review</option>
            <option value="resolved">Resolved</option>
          </select>
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <span>From</span>
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)}
              className="px-3 py-2 border border-gray-200 rounded-lg text-sm" />
            <span>To</span>
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)}
              className="px-3 py-2 border border-gray-200 rounded-lg text-sm" />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 text-xs text-gray-500 uppercase border-b border-gray-100">
                {['Title', 'Employee', 'Site', 'Date/Time', 'Severity', 'Status', 'Actions'].map((h) => (
                  <th key={h} className="px-4 py-3 text-left font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((inc) => (
                <tr key={inc.id} className="text-sm hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{inc.title}</td>
                  <td className="px-4 py-3 text-gray-600">{inc.employeeName}</td>
                  <td className="px-4 py-3 text-gray-600">{inc.siteName ?? '-'}</td>
                  <td className="px-4 py-3 text-gray-500 text-xs">{inc.date} {inc.time}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2.5 py-1 text-[11px] font-semibold rounded-full border capitalize ${severityStyles[inc.severity]}`}>
                      {inc.severity}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2.5 py-1 text-[11px] font-semibold rounded-full border ${incidentStatusStyles[inc.status]}`}>
                      {incidentStatusLabels[inc.status] ?? inc.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <button onClick={() => navigate(`/admin/incidents/${inc.id}`)} title="View"
                      className="p-1.5 rounded-lg hover:bg-blue-50 text-gray-500 hover:text-blue-600">
                      <Eye className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-sm text-gray-400">No incidents match your filters</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

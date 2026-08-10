import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, CheckCircle, XCircle } from 'lucide-react';
import { useLeaveStore } from '@/store/leaveStore';
import { leaveTypeLabels, leaveStatusStyles } from './leaveDisplay';

export default function LeaveRequestsPage() {
  const navigate = useNavigate();
  const leaves = useLeaveStore((s) => s.leaves);
  const approveLeave = useLeaveStore((s) => s.approveLeave);
  const rejectLeave = useLeaveStore((s) => s.rejectLeave);

  const [statusFilter, setStatusFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [actionError, setActionError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = leaves.filter((r) => {
    if (statusFilter && r.status !== statusFilter) return false;
    if (dateFrom && r.leaveDate < dateFrom) return false;
    if (dateTo && r.leaveDate > dateTo) return false;
    return true;
  });

  // Inline approve/reject from the table, as in the original screen. Remarks
  // are left blank here; the detail screen is where they get written.
  const decide = async (id: string, decision: 'approved' | 'rejected') => {
    setActionError('');
    setBusyId(id);
    const result = decision === 'approved'
      ? await approveLeave(id, '')
      : await rejectLeave(id, '');
    setBusyId(null);
    if (!result.success) setActionError(result.error || 'Could not update the request');
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <p className="text-sm text-gray-500">
          {leaves.length} total requests · {leaves.filter((l) => l.status === 'pending').length} pending
        </p>
      </div>

      {actionError && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">{actionError}</div>
      )}

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-100 flex flex-wrap items-center gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white"
          >
            <option value="">All Requests</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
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
                {['Employee', 'ID', 'Site', 'Leave Date', 'Type', 'Reason', 'Status', 'Remarks', 'Actions'].map((h) => (
                  <th key={h} className="px-4 py-3 text-left font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((r) => (
                <tr key={r.id} className="text-sm hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{r.employeeName}</td>
                  <td className="px-4 py-3 font-mono text-xs text-gray-500">{r.employeeCode ?? '-'}</td>
                  <td className="px-4 py-3 text-gray-600">{r.siteName ?? '-'}</td>
                  <td className="px-4 py-3 text-gray-600">{r.leaveDate}</td>
                  <td className="px-4 py-3 text-gray-600">{leaveTypeLabels[r.leaveType] ?? r.leaveType}</td>
                  <td className="px-4 py-3 text-gray-600 max-w-xs truncate">{r.reason}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2.5 py-1 text-[11px] font-semibold rounded-full border capitalize ${leaveStatusStyles[r.status]}`}>
                      {r.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-500">{r.adminRemarks || '-'}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button onClick={() => navigate(`/admin/leaves/${r.id}`)} title="View"
                        className="p-1.5 rounded-lg hover:bg-blue-50 text-gray-500 hover:text-blue-600">
                        <Eye className="w-4 h-4" />
                      </button>
                      {r.status === 'pending' && (
                        <>
                          <button onClick={() => decide(r.id, 'approved')} disabled={busyId === r.id} title="Approve"
                            className="p-1.5 rounded-lg hover:bg-green-50 text-gray-500 hover:text-green-600 disabled:opacity-40">
                            <CheckCircle className="w-4 h-4" />
                          </button>
                          <button onClick={() => decide(r.id, 'rejected')} disabled={busyId === r.id} title="Reject"
                            className="p-1.5 rounded-lg hover:bg-red-50 text-gray-500 hover:text-red-600 disabled:opacity-40">
                            <XCircle className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={9} className="px-4 py-10 text-center text-sm text-gray-400">No leave requests match your filters</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

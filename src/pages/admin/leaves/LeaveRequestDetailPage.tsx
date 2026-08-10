import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle, XCircle } from 'lucide-react';
import { useLeaveStore } from '@/store/leaveStore';
import { leaveTypeLabels, leaveStatusStyles } from './leaveDisplay';

export default function LeaveRequestDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const leave = useLeaveStore((s) => s.leaves.find((l) => l.id === id));
  const approveLeave = useLeaveStore((s) => s.approveLeave);
  const rejectLeave = useLeaveStore((s) => s.rejectLeave);

  const [remarks, setRemarks] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!leave) return <div className="p-6 text-center text-gray-400">Leave request not found</div>;

  const decide = async (decision: 'approved' | 'rejected') => {
    setError('');
    setBusy(true);
    const result = decision === 'approved'
      ? await approveLeave(leave.id, remarks)
      : await rejectLeave(leave.id, remarks);
    setBusy(false);
    if (!result.success) setError(result.error || 'Could not update the request');
  };

  const facts: [string, string][] = [
    ['Leave Type', leaveTypeLabels[leave.leaveType] ?? leave.leaveType],
    ['Leave Date', leave.leaveDate],
    ['Shift', leave.shiftCode ? `${leave.shiftCode} · ${leave.shiftTime ?? ''}` : 'Not linked to a shift'],
    ['Current Status', ''],
  ];

  return (
    <div className="max-w-2xl space-y-5">
      <button onClick={() => navigate('/admin/leaves')}
        className="text-gray-500 flex items-center gap-1 text-sm hover:text-gray-900">
        <ArrowLeft className="w-4 h-4" /> Back to Leave Requests
      </button>

      {/* Employee Details */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h2 className="font-semibold text-gray-900 mb-4">Employee Details</h2>
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-[#1E3A8A]/10 flex items-center justify-center text-[#1E3A8A] text-xl font-bold">
            {leave.employeeName?.[0] ?? '?'}
          </div>
          <div>
            <p className="font-semibold text-gray-900">{leave.employeeName}</p>
            <p className="text-sm text-gray-500">
              {leave.employeeCode ?? '-'}{leave.designation ? ` · ${leave.designation}` : ''}
            </p>
            <p className="text-sm text-gray-500">{leave.siteName ?? '-'}</p>
          </div>
        </div>
      </div>

      {/* Leave Details */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h2 className="font-semibold text-gray-900 mb-4">Leave Details</h2>
        <div className="grid grid-cols-2 gap-4 text-sm">
          {facts.map(([k, v]) => (
            <div key={k}>
              <p className="text-gray-500">{k}</p>
              {k === 'Current Status' ? (
                <span className={`inline-block mt-1 px-2.5 py-1 text-[11px] font-semibold rounded-full border capitalize ${leaveStatusStyles[leave.status]}`}>
                  {leave.status}
                </span>
              ) : (
                <p className="font-medium text-gray-900 mt-0.5">{v}</p>
              )}
            </div>
          ))}
        </div>
        <div className="mt-4 p-4 bg-gray-50 rounded-lg">
          <p className="text-sm text-gray-500 mb-1">Reason</p>
          <p className="text-sm text-gray-900">{leave.reason || 'No reason given'}</p>
        </div>
      </div>

      {/* Admin Action */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h2 className="font-semibold text-gray-900 mb-4">Admin Action</h2>
        {error && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">{error}</div>}
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-1">Admin Remarks</label>
          <textarea
            rows={3}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Add remarks (optional)..."
            disabled={leave.status !== 'pending'}
            className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none disabled:bg-gray-50"
          />
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => decide('approved')}
            disabled={leave.status !== 'pending' || busy}
            className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-green-700 disabled:opacity-40"
          >
            <CheckCircle className="w-4 h-4" />Approve Leave
          </button>
          <button
            onClick={() => decide('rejected')}
            disabled={leave.status !== 'pending' || busy}
            className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-red-700 disabled:opacity-40"
          >
            <XCircle className="w-4 h-4" />Reject Leave
          </button>
        </div>
        {leave.status !== 'pending' && (
          <p className={`mt-3 text-sm font-medium ${leave.status === 'approved' ? 'text-green-600' : 'text-red-600'}`}>
            Leave has been {leave.status}.
            {leave.adminRemarks ? ` Remarks: ${leave.adminRemarks}` : ''}
          </p>
        )}
      </div>
    </div>
  );
}

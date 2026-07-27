import { useState } from 'react';
import { useLeaveStore } from '@/store/leaveStore';
import { useAuditStore } from '@/store/auditStore';
import { CheckCircle, XCircle, Eye, Download } from 'lucide-react';

const statusBadge: Record<string, string> = { pending: 'bg-amber-50 text-amber-600', approved: 'bg-green-50 text-green-600', rejected: 'bg-red-50 text-red-500' };

export default function LeaveRequestsPage() {
  const { leaves, approveLeave, rejectLeave } = useLeaveStore();
  const auditLog = useAuditStore((s) => s.log);
  const [statusFilter, setStatusFilter] = useState('');
  const [modal, setModal] = useState<{ id: string; action: 'approve' | 'reject' } | null>(null);
  const [remarks, setRemarks] = useState('');
  const filtered = leaves.filter((l) => !statusFilter || l.status === statusFilter);

  const handleAction = () => {
    if (!modal) return;
    if (modal.action === 'approve') { approveLeave(modal.id, remarks); auditLog('leave-approved', 'Admin', modal.id, 'leave', `Approved leave. Remarks: ${remarks}`); }
    else { rejectLeave(modal.id, remarks); auditLog('leave-rejected', 'Admin', modal.id, 'leave', `Rejected leave. Remarks: ${remarks}`); }
    setModal(null); setRemarks('');
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6"><p className="text-sm text-gray-500">{leaves.filter((l) => l.status === 'pending').length} pending requests</p></div>
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-100"><select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white"><option value="">All Status</option>{['pending', 'approved', 'rejected'].map((s) => <option key={s}>{s}</option>)}</select></div>
        <div className="overflow-x-auto"><table className="w-full"><thead><tr className="bg-gray-50 text-xs text-gray-500 uppercase border-b border-gray-100">{['Employee', 'Site', 'Date', 'Type', 'Reason', 'Status', 'Actions'].map((h) => <th key={h} className="px-4 py-3 text-left font-medium">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-gray-100">{filtered.map((l) => (
            <tr key={l.id} className="text-sm hover:bg-gray-50"><td className="px-4 py-3 font-medium text-gray-900">{l.employeeName}</td><td className="px-4 py-3 text-gray-600">{l.siteName}</td><td className="px-4 py-3 text-gray-600">{l.leaveDate}</td><td className="px-4 py-3 capitalize text-gray-600">{l.leaveType}</td><td className="px-4 py-3 text-gray-600 max-w-[200px] truncate">{l.reason}</td><td className="px-4 py-3"><span className={`px-2 py-0.5 text-[10px] font-semibold rounded capitalize ${statusBadge[l.status]}`}>{l.status}</span></td>
              <td className="px-4 py-3"><div className="flex items-center gap-1">{l.status === 'pending' && (<><button onClick={() => setModal({ id: l.id, action: 'approve' })} className="p-1.5 rounded-lg hover:bg-green-50 text-gray-500 hover:text-green-600" title="Approve"><CheckCircle className="w-4 h-4" /></button><button onClick={() => setModal({ id: l.id, action: 'reject' })} className="p-1.5 rounded-lg hover:bg-red-50 text-gray-500 hover:text-red-600" title="Reject"><XCircle className="w-4 h-4" /></button></>)}</div></td></tr>
          ))}</tbody></table></div>
      </div>

      {modal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center px-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">{modal.action === 'approve' ? 'Approve' : 'Reject'} Leave Request</h3>
            <textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} rows={3} placeholder="Add remarks (optional)" className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm resize-none mb-4" />
            <div className="flex justify-end gap-3"><button onClick={() => { setModal(null); setRemarks(''); }} className="px-4 py-2 border border-gray-200 rounded-lg text-sm text-gray-700">Cancel</button><button onClick={handleAction} className={`px-4 py-2 rounded-lg text-sm font-medium text-white ${modal.action === 'approve' ? 'bg-green-600 hover:bg-green-700' : 'bg-red-600 hover:bg-red-700'}`}>{modal.action === 'approve' ? 'Approve' : 'Reject'}</button></div>
          </div>
        </div>
      )}
    </div>
  );
}

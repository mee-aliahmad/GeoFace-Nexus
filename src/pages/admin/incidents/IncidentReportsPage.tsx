import { useState } from 'react';
import { useIncidentStore } from '@/store/incidentStore';
import { useAuditStore } from '@/store/auditStore';

const severityBadge: Record<string, string> = { low: 'bg-blue-50 text-blue-600', medium: 'bg-amber-50 text-amber-600', high: 'bg-orange-50 text-orange-600', critical: 'bg-red-50 text-red-500' };
const statusBadge: Record<string, string> = { submitted: 'bg-blue-50 text-blue-600', 'under-review': 'bg-amber-50 text-amber-600', resolved: 'bg-green-50 text-green-600' };

export default function IncidentReportsPage() {
  const { incidents, markUnderReview, markResolved } = useIncidentStore();
  const auditLog = useAuditStore((s) => s.log);
  const [statusFilter, setStatusFilter] = useState('');
  const [modal, setModal] = useState<{ id: string; action: 'review' | 'resolve' } | null>(null);
  const [remarks, setRemarks] = useState('');
  const filtered = incidents.filter((i) => !statusFilter || i.status === statusFilter);

  const handleAction = () => {
    if (!modal) return;
    if (modal.action === 'review') markUnderReview(modal.id);
    else { markResolved(modal.id, remarks); auditLog('incident-resolved', 'Admin', modal.id, 'incident', `Resolved. Remarks: ${remarks}`); }
    setModal(null); setRemarks('');
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6"><p className="text-sm text-gray-500">{incidents.filter((i) => i.status !== 'resolved').length} open incidents</p></div>
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-100"><select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white"><option value="">All Status</option>{['submitted', 'under-review', 'resolved'].map((s) => <option key={s} value={s}>{s}</option>)}</select></div>
        <div className="overflow-x-auto"><table className="w-full"><thead><tr className="bg-gray-50 text-xs text-gray-500 uppercase border-b border-gray-100">{['ID', 'Title', 'Employee', 'Site', 'Severity', 'Date', 'Status', 'Actions'].map((h) => <th key={h} className="px-4 py-3 text-left font-medium">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-gray-100">{filtered.map((i) => (
            <tr key={i.id} className="text-sm hover:bg-gray-50"><td className="px-4 py-3 font-mono text-xs text-gray-500">{i.id}</td><td className="px-4 py-3 font-medium text-gray-900 max-w-[200px] truncate">{i.title}</td><td className="px-4 py-3 text-gray-600">{i.employeeName}</td><td className="px-4 py-3 text-gray-600">{i.siteName}</td><td className="px-4 py-3"><span className={`px-2 py-0.5 text-[10px] font-semibold rounded capitalize ${severityBadge[i.severity]}`}>{i.severity}</span></td><td className="px-4 py-3 text-gray-600">{i.date}</td><td className="px-4 py-3"><span className={`px-2 py-0.5 text-[10px] font-semibold rounded capitalize ${statusBadge[i.status]}`}>{i.status.replace('-', ' ')}</span></td>
              <td className="px-4 py-3"><div className="flex items-center gap-1">{i.status === 'submitted' && <button onClick={() => { markUnderReview(i.id); }} className="px-2 py-1 text-xs font-medium text-blue-600 bg-blue-50 rounded hover:bg-blue-100">Review</button>}{i.status === 'under-review' && <button onClick={() => setModal({ id: i.id, action: 'resolve' })} className="px-2 py-1 text-xs font-medium text-green-600 bg-green-50 rounded hover:bg-green-100">Resolve</button>}</div></td></tr>
          ))}</tbody></table></div>
      </div>
      {modal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center px-4"><div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6"><h3 className="text-lg font-semibold text-gray-900 mb-4">Resolve Incident</h3><textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} rows={3} placeholder="Resolution remarks..." className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm resize-none mb-4" /><div className="flex justify-end gap-3"><button onClick={() => setModal(null)} className="px-4 py-2 border border-gray-200 rounded-lg text-sm text-gray-700">Cancel</button><button onClick={handleAction} className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700">Mark Resolved</button></div></div></div>
      )}
    </div>
  );
}

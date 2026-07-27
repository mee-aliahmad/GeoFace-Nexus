import { useState } from 'react';
import { useAuditStore } from '@/store/auditStore';
import { Download, Filter, ClipboardCheck } from 'lucide-react';
import { exportToCSV } from '@/utils/csvExport';
import type { AuditActionType } from '@/constants/enums';
import { getRelativeTime } from '@/utils/formatters';

const actionBadge: Record<string, string> = { 'shift-assigned': 'bg-blue-50 text-blue-600', 'leave-approved': 'bg-green-50 text-green-600', 'leave-rejected': 'bg-red-50 text-red-500', 'employee-created': 'bg-purple-50 text-purple-600', 'employee-updated': 'bg-amber-50 text-amber-600', 'incident-resolved': 'bg-emerald-50 text-emerald-600', 'site-created': 'bg-teal-50 text-teal-600', 'site-updated': 'bg-cyan-50 text-cyan-600', 'alert-sent': 'bg-orange-50 text-orange-600' };
const actionLabels: Record<string, string> = { 'shift-assigned': 'Shift Assigned', 'leave-approved': 'Leave Approved', 'leave-rejected': 'Leave Rejected', 'employee-created': 'Employee Created', 'employee-updated': 'Employee Updated', 'incident-resolved': 'Incident Resolved', 'site-created': 'Site Created', 'site-updated': 'Site Updated', 'alert-sent': 'Alert Sent' };

export default function AuditLogPage() {
  const entries = useAuditStore((s) => s.entries);
  const [actionFilter, setActionFilter] = useState('');
  const filtered = entries.filter((e) => !actionFilter || e.action === actionFilter).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <p className="text-sm text-gray-500">{entries.length} total entries</p>
        <button onClick={() => exportToCSV(filtered as any, 'audit_log', [{ key: 'timestamp', label: 'Timestamp' }, { key: 'action', label: 'Action' }, { key: 'actor', label: 'Actor' }, { key: 'targetEntity', label: 'Target' }, { key: 'details', label: 'Details' }])} className="px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 flex items-center gap-2 hover:bg-gray-50"><Download className="w-4 h-4" />Export</button>
      </div>
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-100 flex gap-3">
          <select value={actionFilter} onChange={(e) => setActionFilter(e.target.value)} className="px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white"><option value="">All Actions</option>{Object.entries(actionLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </div>
        <div className="divide-y divide-gray-100">{filtered.map((e) => (
          <div key={e.id} className="flex items-start gap-4 px-5 py-4 hover:bg-gray-50 transition-colors">
            <div className="w-9 h-9 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0 mt-0.5"><ClipboardCheck className="w-4.5 h-4.5 text-gray-500" /></div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap"><span className={`px-2 py-0.5 text-[10px] font-semibold rounded ${actionBadge[e.action] || 'bg-gray-100 text-gray-500'}`}>{actionLabels[e.action] || e.action}</span><span className="text-xs text-gray-500">by {e.actor}</span></div>
              <p className="text-sm text-gray-900 mt-1">{e.details}</p>
              <p className="text-xs text-gray-400 mt-1">Target: {e.targetEntity}</p>
            </div>
            <span className="text-xs text-gray-400 flex-shrink-0">{getRelativeTime(e.timestamp)}</span>
          </div>
        ))}</div>
        {filtered.length === 0 && <div className="py-16 text-center text-gray-400 text-sm">No audit log entries found</div>}
      </div>
    </div>
  );
}

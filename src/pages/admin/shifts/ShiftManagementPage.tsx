import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Eye, Edit, X } from 'lucide-react';
import { useShiftStore } from '@/store/shiftStore';

const statusColors: Record<string, string> = {
  active: 'bg-blue-50 text-blue-600',
  upcoming: 'bg-blue-50 text-blue-600',
  completed: 'bg-green-50 text-green-600',
  missed: 'bg-red-50 text-red-500',
  cancelled: 'bg-gray-100 text-gray-500',
};

export default function ShiftManagementPage() {
  const navigate = useNavigate();
  const shifts = useShiftStore((s) => s.shifts);
  const cancelShift = useShiftStore((s) => s.cancelShift);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [actionError, setActionError] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Matches across several fields, any of which may be absent: employeeName
  // and siteName are nullable in the API schema, and shiftCode is missing
  // entirely if the backend has not been restarted since the migration.
  // Calling .toLowerCase() on those directly crashed the whole page.
  const matches = (value: string | undefined | null, needle: string) =>
    (value ?? '').toLowerCase().includes(needle);

  const filtered = shifts.filter((s) => {
    if (statusFilter && s.status !== statusFilter) return false;
    if (!search.trim()) return true;
    const needle = search.trim().toLowerCase();
    return (
      matches(s.employeeName, needle) ||
      matches(s.siteName, needle) ||
      matches(s.shiftCode, needle)
    );
  });

  const handleCancel = async (id: string, code: string) => {
    // Cancelling keeps the row and its history; nothing is destroyed.
    if (!window.confirm(`Cancel shift ${code}? The record is kept as evidence.`)) return;
    setActionError('');
    setDeletingId(id);
    const result = await cancelShift(id);
    setDeletingId(null);
    if (!result.success) setActionError(result.error || 'Could not cancel shift');
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <p className="text-sm text-gray-500">{shifts.length} total shifts</p>
        <div className="flex gap-3">
          <button onClick={() => navigate('/admin/shifts/assign')} className="px-4 py-2 bg-[#1E3A8A] text-white rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-[#1E3A8A]/90">
            <Plus className="w-4 h-4" />Assign New Shift
          </button>
        </div>
      </div>

      {actionError && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">{actionError}</div>
      )}

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-100 flex gap-3">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search employee or site..."
            className="px-3 py-2 border border-gray-200 rounded-lg text-sm flex-1 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white"
          >
            <option value="">All Status</option>
            <option value="active">Active</option>
            <option value="upcoming">Upcoming</option>
            <option value="completed">Completed</option>
            <option value="missed">Missed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 text-xs text-gray-500 uppercase border-b border-gray-100">
                {['Shift ID', 'Employee', 'Site', 'Date', 'Start', 'End', 'Hours', 'Alerts', 'Status', 'Actions'].map((h) => (
                  <th key={h} className="px-4 py-3 text-left font-medium tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((s) => (
                <tr key={s.id} className="text-sm hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-4 font-mono text-xs text-gray-500">{s.shiftCode ?? '-'}</td>
                  <td className="px-4 py-4 font-bold text-gray-900">{s.employeeName}</td>
                  <td className="px-4 py-4 text-gray-600">{s.siteName}</td>
                  <td className="px-4 py-4 text-gray-600">{s.date}</td>
                  <td className="px-4 py-4 text-gray-600">{s.startTime}</td>
                  <td className="px-4 py-4 text-gray-600">{s.endTime}</td>
                  <td className="px-4 py-4 font-semibold text-gray-900">{s.totalHours}h</td>
                  <td className={`px-4 py-4 font-semibold ${s.alertCount > 0 ? 'text-amber-500' : 'text-gray-300'}`}>{s.alertCount}</td>
                  <td className="px-4 py-4">
                    <span className={`px-2.5 py-1 text-[11px] font-semibold rounded-full capitalize ${statusColors[s.status]}`}>{s.status}</span>
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-2 text-gray-400">
                      <button onClick={() => navigate(`/admin/shifts/${s.id}`)} title="View" className="hover:text-blue-600 transition-colors">
                        <Eye className="w-[18px] h-[18px]" />
                      </button>
                      <button onClick={() => navigate(`/admin/shifts/edit/${s.id}`)} title="Edit" className="hover:text-amber-600 transition-colors">
                        <Edit className="w-[18px] h-[18px]" />
                      </button>
                      <button
                        onClick={() => handleCancel(s.id, s.shiftCode)}
                        disabled={deletingId === s.id || s.status === 'cancelled'}
                        title={s.status === 'cancelled' ? 'Already cancelled' : 'Cancel shift'}
                        className="hover:text-red-600 transition-colors disabled:opacity-30"
                      >
                        <X className="w-[18px] h-[18px]" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-sm text-gray-400">No shifts match your filters</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

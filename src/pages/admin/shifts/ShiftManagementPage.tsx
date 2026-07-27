import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Eye, Edit, XCircle, Clock } from 'lucide-react';
import { useShiftStore } from '@/store/shiftStore';

const statusColors: Record<string, string> = { active: 'bg-green-50 text-green-600', upcoming: 'bg-blue-50 text-blue-600', completed: 'bg-gray-100 text-gray-500', missed: 'bg-red-50 text-red-500' };

export default function ShiftManagementPage() {
  const navigate = useNavigate();
  const shifts = useShiftStore((s) => s.shifts);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const filtered = shifts.filter((s) => (!statusFilter || s.status === statusFilter) && (!search || s.employeeName.toLowerCase().includes(search.toLowerCase()) || s.siteName.toLowerCase().includes(search.toLowerCase())));

  return (
    <div>
      <div className="flex items-center justify-between mb-6"><p className="text-sm text-gray-500">{shifts.length} total shifts</p><div className="flex gap-3"><button onClick={() => navigate('/admin/shifts/assign')} className="px-4 py-2 bg-[#1E3A8A] text-white rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-[#1E3A8A]/90"><Plus className="w-4 h-4" />Assign New Shift</button></div></div>
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-100 flex gap-3"><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search employee or site..." className="px-3 py-2 border border-gray-200 rounded-lg text-sm w-64 focus:outline-none focus:ring-2 focus:ring-blue-500" /><select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white"><option value="">All Status</option><option value="active">Active</option><option value="upcoming">Upcoming</option><option value="completed">Completed</option><option value="missed">Missed</option></select></div>
        <div className="overflow-x-auto"><table className="w-full"><thead><tr className="bg-gray-50 text-xs text-gray-500 uppercase border-b border-gray-100">{['ID', 'Employee', 'Site', 'Date', 'Time', 'Hours', 'Alerts', 'Status'].map((h) => <th key={h} className="px-4 py-3 text-left font-medium">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-gray-100">{filtered.map((s) => (
            <tr key={s.id} className="text-sm hover:bg-gray-50"><td className="px-4 py-3 font-mono text-xs text-gray-500">{s.id}</td><td className="px-4 py-3 font-medium text-gray-900">{s.employeeName}</td><td className="px-4 py-3 text-gray-600">{s.siteName}</td><td className="px-4 py-3 text-gray-600">{s.date}</td><td className="px-4 py-3 text-gray-600">{s.startTime}–{s.endTime}</td><td className="px-4 py-3 text-gray-900">{s.totalHours}h</td><td className="px-4 py-3 text-gray-600">{s.alertCount}</td><td className="px-4 py-3"><span className={`px-2 py-0.5 text-[10px] font-semibold rounded capitalize ${statusColors[s.status]}`}>{s.status}</span></td></tr>
          ))}</tbody></table></div>
      </div>
    </div>
  );
}

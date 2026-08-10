import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UserPlus, Download, Eye, Edit, UserX } from 'lucide-react';
import { useEmployeeStore } from '@/store/employeeStore';
import { useSiteStore } from '@/store/siteStore';

const statusBadge: Record<string, string> = { active: 'bg-green-50 text-green-600 border-green-200', inactive: 'bg-gray-100 text-gray-500 border-gray-200' };

export default function EmployeeManagementPage() {
  const employees = useEmployeeStore((s) => s.employees);
  const sites = useSiteStore((s) => s.sites);
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [faceFilter, setFaceFilter] = useState('');

  const filtered = employees.filter((e) => {
    const matchSearch = !search || e.name.toLowerCase().includes(search.toLowerCase()) || e.id.toLowerCase().includes(search.toLowerCase());
    const matchRole = !roleFilter || e.designation === roleFilter;
    const matchStatus = !statusFilter || e.status === statusFilter;
    const matchFace = !faceFilter || (faceFilter === 'enrolled' ? e.faceEnrolled : !e.faceEnrolled);
    return matchSearch && matchRole && matchStatus && matchFace;
  });

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <p className="text-sm text-gray-500">{employees.length} total employees</p>
        <div className="flex gap-3">
          <button className="px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 flex items-center gap-2 hover:bg-gray-50"><Download className="w-4 h-4" />Export</button>
          <button onClick={() => navigate('/admin/employees/new')} className="px-4 py-2 bg-[#1E3A8A] text-white rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-[#1E3A8A]/90"><UserPlus className="w-4 h-4" />Add Employee</button>
        </div>
      </div>
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-100 flex flex-wrap gap-3">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or ID..." className="px-3 py-2 border border-gray-200 rounded-lg text-sm w-64 focus:outline-none focus:ring-2 focus:ring-blue-500" />
          <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white"><option value="">All Roles</option>{['Security Guard', 'Senior Guard', 'Supervisor', 'Field Officer', 'Site Supervisor'].map((r) => <option key={r}>{r}</option>)}</select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white"><option value="">All Status</option><option value="active">Active</option><option value="inactive">Inactive</option></select>
          <select value={faceFilter} onChange={(e) => setFaceFilter(e.target.value)} className="px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white"><option value="">Face Status</option><option value="enrolled">Enrolled</option><option value="not-enrolled">Not Enrolled</option></select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr className="bg-gray-50 text-xs text-gray-500 uppercase border-b border-gray-100">{['Emp ID', 'Name', 'Role', 'Phone', 'Assigned Site', 'Face', 'Status', 'Actions'].map((h) => <th key={h} className="px-4 py-3 text-left font-medium">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((e) => {
                const site = sites.find((s) => s.id === e.assignedSiteId);
                return (
                  <tr key={e.id} className="text-sm hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs text-gray-500">{e.employeeCode}</td>
                    <td className="px-4 py-3"><div className="flex items-center gap-2"><div className="w-7 h-7 rounded-full bg-[#1E3A8A]/10 flex items-center justify-center text-[#1E3A8A] text-xs font-semibold">{e.name[0]}</div><span className="font-medium text-gray-900">{e.name}</span></div></td>
                    <td className="px-4 py-3 text-gray-600">{e.designation}</td>
                    <td className="px-4 py-3 text-gray-600">{e.phone}</td>
                    <td className="px-4 py-3 text-gray-600">{site?.name || e.assignedSiteId}</td>
                    <td className="px-4 py-3"><span className={`px-2 py-0.5 text-[10px] font-semibold rounded border ${e.faceEnrolled ? 'bg-green-50 text-green-600 border-green-200' : 'bg-red-50 text-red-500 border-red-200'}`}>{e.faceEnrolled ? 'Enrolled' : 'Not Enrolled'}</span></td>
                    <td className="px-4 py-3"><span className={`px-2 py-0.5 text-[10px] font-semibold rounded border capitalize ${statusBadge[e.status]}`}>{e.status}</span></td>
                    <td className="px-4 py-3"><div className="flex items-center gap-1">
                      <button onClick={() => navigate(`/admin/employees/${e.id}`)} className="p-1.5 rounded-lg hover:bg-blue-50 text-gray-500 hover:text-blue-600" title="View"><Eye className="w-4 h-4" /></button>
                      <button onClick={() => navigate(`/admin/employees/edit/${e.id}`)} className="p-1.5 rounded-lg hover:bg-amber-50 text-gray-500 hover:text-amber-600" title="Edit"><Edit className="w-4 h-4" /></button>
                      <button className="p-1.5 rounded-lg hover:bg-red-50 text-gray-500 hover:text-red-600" title="Deactivate"><UserX className="w-4 h-4" /></button>
                    </div></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filtered.length === 0 && <div className="py-16 text-center text-gray-400 text-sm">No employees found matching filters.</div>}
        </div>
        <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
          <span>Showing {filtered.length} of {employees.length}</span>
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Map, Eye, Edit, Trash2 } from 'lucide-react';
import { sites } from '@/data/sites';

export default function SitesPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const filtered = sites.filter((s) => (!search || s.name.toLowerCase().includes(search.toLowerCase())) && (!statusFilter || s.status === statusFilter));

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <p className="text-sm text-gray-500">{sites.length} total sites</p>
        <div className="flex gap-3"><button className="px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 flex items-center gap-2 hover:bg-gray-50"><Map className="w-4 h-4" />View on Map</button><button onClick={() => navigate('/admin/sites/new')} className="px-4 py-2 bg-[#1E3A8A] text-white rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-[#1E3A8A]/90"><Plus className="w-4 h-4" />Add New Site</button></div>
      </div>
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-100 flex gap-3"><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search sites..." className="px-3 py-2 border border-gray-200 rounded-lg text-sm w-64 focus:outline-none focus:ring-2 focus:ring-blue-500" /><select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white"><option value="">All Status</option><option value="active">Active</option><option value="inactive">Inactive</option></select></div>
        <div className="overflow-x-auto"><table className="w-full"><thead><tr className="bg-gray-50 text-xs text-gray-500 uppercase border-b border-gray-100">{['Site Name', 'Address', 'Coordinates', 'Radius', 'Employees', 'Status', 'Actions'].map((h) => <th key={h} className="px-4 py-3 text-left font-medium">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-gray-100">{filtered.map((s) => (
            <tr key={s.id} className="text-sm hover:bg-gray-50 transition-colors">
              <td className="px-4 py-3 font-medium text-gray-900">{s.name}</td>
              <td className="px-4 py-3 text-gray-600 max-w-xs truncate">{s.address}</td>
              <td className="px-4 py-3 font-mono text-xs text-gray-500">{s.latitude.toFixed(4)}, {s.longitude.toFixed(4)}</td>
              <td className="px-4 py-3 text-gray-600">{s.radius}m</td>
              <td className="px-4 py-3 text-gray-900 font-medium">{s.employeeCount}</td>
              <td className="px-4 py-3"><span className={`px-2 py-0.5 text-[10px] font-semibold rounded border capitalize ${s.status === 'active' ? 'bg-green-50 text-green-600 border-green-200' : 'bg-gray-100 text-gray-500 border-gray-200'}`}>{s.status}</span></td>
              <td className="px-4 py-3"><div className="flex items-center gap-1"><button onClick={() => navigate(`/admin/sites/${s.id}`)} className="p-1.5 rounded-lg hover:bg-blue-50 text-gray-500 hover:text-blue-600"><Eye className="w-4 h-4" /></button><button onClick={() => navigate('/admin/sites/new')} className="p-1.5 rounded-lg hover:bg-amber-50 text-gray-500 hover:text-amber-600"><Edit className="w-4 h-4" /></button><button className="p-1.5 rounded-lg hover:bg-red-50 text-gray-500 hover:text-red-600"><Trash2 className="w-4 h-4" /></button></div></td>
            </tr>
          ))}</tbody></table></div>
      </div>
    </div>
  );
}

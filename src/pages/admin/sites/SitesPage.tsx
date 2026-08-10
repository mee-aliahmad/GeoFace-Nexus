import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Map, Eye, Edit, X } from 'lucide-react';
import { useSiteStore } from '@/store/siteStore';

const statusColors: Record<string, string> = {
  active: 'bg-blue-50 text-blue-600',
  inactive: 'bg-gray-100 text-gray-500',
};

export default function SitesPage() {
  const sites = useSiteStore((s) => s.sites);
  const removeSite = useSiteStore((s) => s.remove);
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [actionError, setActionError] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Every field is coalesced: siteCode is absent on a stale backend, and
  // address is nullable. See ShiftManagementPage for the same guard.
  const matches = (value: string | undefined | null, needle: string) =>
    (value ?? '').toLowerCase().includes(needle);

  const filtered = sites.filter((s) => {
    if (statusFilter && s.status !== statusFilter) return false;
    if (!search.trim()) return true;
    const needle = search.trim().toLowerCase();
    return matches(s.name, needle) || matches(s.siteCode, needle) || matches(s.address, needle);
  });

  const handleDelete = async (id: string, name: string) => {
    // Irreversible, so confirm first.
    if (!window.confirm(`Delete "${name}"? This cannot be undone.`)) return;
    setActionError('');
    setDeletingId(id);
    const result = await removeSite(id);
    setDeletingId(null);
    if (!result.success) setActionError(result.error || 'Could not delete site');
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <p className="text-sm text-gray-500">{sites.length} total sites</p>
        <div className="flex gap-3">
          <button className="px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 flex items-center gap-2 hover:bg-gray-50">
            <Map className="w-4 h-4" />View on Map
          </button>
          <button onClick={() => navigate('/admin/sites/new')} className="px-4 py-2 bg-[#1E3A8A] text-white rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-[#1E3A8A]/90">
            <Plus className="w-4 h-4" />Add New Site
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
            placeholder="Search site or address..."
            className="px-3 py-2 border border-gray-200 rounded-lg text-sm flex-1 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white"
          >
            <option value="">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 text-xs text-gray-500 uppercase border-b border-gray-100">
                {['Site ID', 'Site Name', 'Address', 'Coordinates', 'Radius', 'Supervisor', 'Employees', 'Status', 'Actions'].map((h) => (
                  <th key={h} className="px-4 py-3 text-left font-medium tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((s) => (
                <tr key={s.id} className="text-sm hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-4 font-mono text-xs text-gray-500">{s.siteCode ?? '-'}</td>
                  <td className="px-4 py-4 font-bold text-gray-900">{s.name}</td>
                  <td className="px-4 py-4 text-gray-600 max-w-xs truncate">{s.address}</td>
                  <td className="px-4 py-4 font-mono text-xs text-gray-500">{s.latitude.toFixed(4)}, {s.longitude.toFixed(4)}</td>
                  <td className="px-4 py-4 font-semibold text-gray-900">{s.radius}m</td>
                  <td className="px-4 py-4 text-gray-600">{s.supervisor || <span className="text-gray-300">-</span>}</td>
                  <td className="px-4 py-4 font-semibold text-gray-900">{s.employeeCount}</td>
                  <td className="px-4 py-4">
                    <span className={`px-2.5 py-1 text-[11px] font-semibold rounded-full capitalize ${statusColors[s.status]}`}>{s.status}</span>
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-2 text-gray-400">
                      <button onClick={() => navigate(`/admin/sites/${s.id}`)} title="View" className="hover:text-blue-600 transition-colors">
                        <Eye className="w-[18px] h-[18px]" />
                      </button>
                      <button onClick={() => navigate(`/admin/sites/edit/${s.id}`)} title="Edit" className="hover:text-amber-600 transition-colors">
                        <Edit className="w-[18px] h-[18px]" />
                      </button>
                      <button
                        onClick={() => handleDelete(s.id, s.name)}
                        disabled={deletingId === s.id}
                        title="Delete"
                        className="hover:text-red-600 transition-colors disabled:opacity-40"
                      >
                        <X className="w-[18px] h-[18px]" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-sm text-gray-400">No sites match your filters</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

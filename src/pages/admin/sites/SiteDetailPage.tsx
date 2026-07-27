import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, MapPin, Users, Edit, Clock } from 'lucide-react';
import { sites } from '@/data/sites';
import { employees } from '@/data/employees';
import { useShiftStore } from '@/store/shiftStore';

export default function SiteDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const site = sites.find((s) => s.id === id);
  const siteEmployees = employees.filter((e) => e.assignedSiteId === id);
  const shifts = useShiftStore((s) => s.shifts).filter((s) => s.siteId === id);

  if (!site) return <div className="p-6 text-center text-gray-400">Site not found</div>;

  return (
    <div>
      <button onClick={() => navigate('/admin/sites')} className="text-gray-500 mb-4 flex items-center gap-1 text-sm hover:text-gray-900"><ArrowLeft className="w-4 h-4" /> Back to Sites</button>
      <div className="grid grid-cols-3 gap-6">
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-gray-900">{site.name}</h2>
              <span className={`px-2.5 py-1 text-xs font-semibold rounded capitalize ${site.status === 'active' ? 'bg-green-50 text-green-600' : 'bg-gray-100 text-gray-500'}`}>{site.status}</span>
            </div>
            <div className="space-y-3">{[{ icon: MapPin, label: 'Address', value: site.address }, { icon: MapPin, label: 'Coordinates', value: `${site.latitude.toFixed(4)}, ${site.longitude.toFixed(4)}` }, { icon: MapPin, label: 'Geofence Radius', value: `${site.radius}m` }, { icon: Users, label: 'Supervisor', value: site.supervisor }, { icon: Users, label: 'Employees', value: `${siteEmployees.length} assigned` }].map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg"><Icon className="w-4 h-4 text-[#1E3A8A]" /><div><p className="text-[10px] text-gray-500 uppercase">{label}</p><p className="text-sm font-medium text-gray-900">{value}</p></div></div>
            ))}</div>
            <button onClick={() => navigate('/admin/sites/new')} className="w-full mt-5 px-3 py-2 bg-[#1E3A8A] text-white rounded-lg text-sm font-medium flex items-center justify-center gap-2 hover:bg-[#1E3A8A]/90"><Edit className="w-4 h-4" />Edit Site</button>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
            <h3 className="font-semibold text-gray-900 mb-4">Geofence Map</h3>
            <div className="bg-gradient-to-br from-green-100 to-blue-100 rounded-xl aspect-square flex items-center justify-center relative overflow-hidden">
              <div className="absolute rounded-full border-2 border-[#1E3A8A] border-dashed bg-[#1E3A8A]/5" style={{ width: `${Math.min(site.radius * 0.8, 200)}px`, height: `${Math.min(site.radius * 0.8, 200)}px` }} />
              <div className="relative z-10"><div className="w-6 h-6 bg-[#1E3A8A] rounded-full flex items-center justify-center shadow-lg"><MapPin className="w-3 h-3 text-white" /></div></div>
            </div>
          </div>
        </div>
        <div className="col-span-2 space-y-6">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
            <h3 className="font-semibold text-gray-900 mb-4">Assigned Employees ({siteEmployees.length})</h3>
            {siteEmployees.length > 0 ? (
              <div className="overflow-x-auto"><table className="w-full"><thead><tr className="bg-gray-50 text-xs text-gray-500 uppercase border-b border-gray-100">{['ID', 'Name', 'Designation', 'Face', 'Status'].map((h) => <th key={h} className="px-3 py-2 text-left font-medium">{h}</th>)}</tr></thead><tbody className="divide-y divide-gray-100">{siteEmployees.map((e) => <tr key={e.id} className="text-sm hover:bg-gray-50 cursor-pointer" onClick={() => navigate(`/admin/employees/${e.id}`)}><td className="px-3 py-2 font-mono text-xs text-gray-500">{e.id}</td><td className="px-3 py-2 font-medium text-gray-900">{e.name}</td><td className="px-3 py-2 text-gray-600">{e.designation}</td><td className="px-3 py-2"><span className={`px-2 py-0.5 text-[10px] font-semibold rounded ${e.faceEnrolled ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-500'}`}>{e.faceEnrolled ? '✓' : '✗'}</span></td><td className="px-3 py-2"><span className={`px-2 py-0.5 text-[10px] font-semibold rounded capitalize ${e.status === 'active' ? 'bg-green-50 text-green-600' : 'bg-gray-100 text-gray-500'}`}>{e.status}</span></td></tr>)}</tbody></table></div>
            ) : <p className="text-sm text-gray-400 text-center py-6">No employees assigned</p>}
          </div>
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
            <h3 className="font-semibold text-gray-900 mb-4">Recent Shifts</h3>
            <div className="overflow-x-auto"><table className="w-full"><thead><tr className="bg-gray-50 text-xs text-gray-500 uppercase border-b border-gray-100">{['Date', 'Employee', 'Time', 'Status'].map((h) => <th key={h} className="px-3 py-2 text-left font-medium">{h}</th>)}</tr></thead><tbody className="divide-y divide-gray-100">{shifts.slice(0, 8).map((s) => <tr key={s.id} className="text-sm"><td className="px-3 py-2 text-gray-600">{s.date}</td><td className="px-3 py-2 font-medium text-gray-900">{s.employeeName}</td><td className="px-3 py-2 text-gray-600">{s.startTime}–{s.endTime}</td><td className="px-3 py-2"><span className={`px-2 py-0.5 text-[10px] font-semibold rounded capitalize ${s.status === 'completed' ? 'bg-green-50 text-green-600' : s.status === 'active' ? 'bg-blue-50 text-blue-600' : 'bg-gray-100 text-gray-500'}`}>{s.status}</span></td></tr>)}</tbody></table></div>
          </div>
        </div>
      </div>
    </div>
  );
}

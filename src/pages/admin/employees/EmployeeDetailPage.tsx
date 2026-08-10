import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Mail, Phone, MapPin, Calendar, Shield, Clock, Camera, Edit } from 'lucide-react';
import { useEmployeeStore } from '@/store/employeeStore';
import { useSiteStore } from '@/store/siteStore';
import { useShiftStore } from '@/store/shiftStore';
import { useAttendanceStore } from '@/store/attendanceStore';
import { ActivityTimeline } from '@/components/ActivityTimeline';
import { activityTimelineEvents } from '@/data/activityTimeline';

export default function EmployeeDetailPage() {
  const employees = useEmployeeStore((s) => s.employees);
  const sites = useSiteStore((s) => s.sites);
  const { id } = useParams();
  const navigate = useNavigate();
  const emp = employees.find((e) => e.id === id);
  const site = sites.find((s) => s.id === emp?.assignedSiteId);
  const empShifts = useShiftStore((s) => s.getEmployeeShifts)(id || '');
  const empRecords = useAttendanceStore((s) => s.getEmployeeRecords)(id || '');
  const empTimeline = activityTimelineEvents.filter((e) => e.employeeId === id);

  if (!emp) return <div className="p-6 text-center text-gray-400">Employee not found</div>;

  return (
    <div>
      <button onClick={() => navigate('/admin/employees')} className="text-gray-500 mb-4 flex items-center gap-1 text-sm hover:text-gray-900"><ArrowLeft className="w-4 h-4" /> Back to Employees</button>
      <div className="grid grid-cols-3 gap-6">
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
            <div className="flex items-center gap-4 mb-5">
              <div className="w-14 h-14 rounded-full bg-[#1E3A8A]/10 flex items-center justify-center text-[#1E3A8A] text-xl font-bold">{emp.name[0]}</div>
              <div className="flex-1"><h2 className="text-lg font-bold text-gray-900">{emp.name}</h2><p className="text-sm text-gray-500">{emp.designation}</p></div>
              <span className={`px-2.5 py-1 text-xs font-semibold rounded capitalize ${emp.status === 'active' ? 'bg-green-50 text-green-600' : 'bg-gray-100 text-gray-500'}`}>{emp.status}</span>
            </div>
            <div className="space-y-3">{[{ icon: Mail, label: 'Email', value: emp.email }, { icon: Phone, label: 'Phone', value: emp.phone }, { icon: MapPin, label: 'Site', value: site?.name || emp.assignedSiteId }, { icon: Calendar, label: 'Join Date', value: emp.joinDate }, { icon: Shield, label: 'Face Enrolled', value: emp.faceEnrolled ? 'Yes' : 'Not Enrolled' }].map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg"><Icon className="w-4 h-4 text-[#1E3A8A]" /><div><p className="text-[10px] text-gray-500 uppercase">{label}</p><p className="text-sm font-medium text-gray-900">{value}</p></div></div>
            ))}</div>
            <div className="flex gap-3 mt-5"><button onClick={() => navigate(`/admin/employees/edit/${emp.id}`)} className="flex-1 px-3 py-2 bg-[#1E3A8A] text-white rounded-lg text-sm font-medium flex items-center justify-center gap-2 hover:bg-[#1E3A8A]/90"><Edit className="w-4 h-4" />Edit</button><button onClick={() => navigate('/admin/employees/face-enroll')} className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 flex items-center justify-center gap-2 hover:bg-gray-50"><Camera className="w-4 h-4" />Face Enroll</button></div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
            <h3 className="font-semibold text-gray-900 mb-3">Stats</h3>
            <div className="grid grid-cols-2 gap-3">{[{ label: 'Total Shifts', value: empShifts.length }, { label: 'Attendance Records', value: empRecords.length }, { label: 'Completed Shifts', value: empShifts.filter((s) => s.status === 'completed').length }, { label: 'On-Time Rate', value: `${Math.round((empRecords.filter((r) => r.status === 'present').length / Math.max(empRecords.length, 1)) * 100)}%` }].map(({ label, value }) => <div key={label} className="p-3 bg-gray-50 rounded-lg text-center"><p className="text-lg font-bold text-gray-900">{value}</p><p className="text-[10px] text-gray-500">{label}</p></div>)}</div>
          </div>
        </div>
        <div className="col-span-2 space-y-6">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
            <h3 className="font-semibold text-gray-900 mb-4">Recent Shifts</h3>
            <div className="overflow-x-auto"><table className="w-full"><thead><tr className="bg-gray-50 text-xs text-gray-500 uppercase border-b border-gray-100">{['Date', 'Site', 'Time', 'Hours', 'Status'].map((h) => <th key={h} className="px-3 py-2 text-left font-medium">{h}</th>)}</tr></thead><tbody className="divide-y divide-gray-100">{empShifts.slice(0, 5).map((s) => <tr key={s.id} className="text-sm"><td className="px-3 py-2 text-gray-600">{s.date}</td><td className="px-3 py-2 text-gray-900">{s.siteName}</td><td className="px-3 py-2 text-gray-600">{s.startTime}–{s.endTime}</td><td className="px-3 py-2 text-gray-900">{s.totalHours}h</td><td className="px-3 py-2"><span className={`px-2 py-0.5 text-[10px] font-semibold rounded capitalize ${s.status === 'completed' ? 'bg-green-50 text-green-600' : s.status === 'active' ? 'bg-blue-50 text-blue-600' : 'bg-gray-100 text-gray-500'}`}>{s.status}</span></td></tr>)}</tbody></table></div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
            <h3 className="font-semibold text-gray-900 mb-4">Activity Timeline</h3>
            {empTimeline.length > 0 ? <ActivityTimeline events={empTimeline} maxItems={10} /> : <p className="text-sm text-gray-400 text-center py-6">No recent activity</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

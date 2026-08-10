import { useNavigate } from 'react-router-dom';
import {
  Users, MapPin, Clock, CheckCircle, XCircle, Bell, AlertTriangle,
  Calendar, ShieldAlert, Plus, UserPlus, Send, TrendingUp
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { useShiftStore } from '@/store/shiftStore';
import { useAttendanceStore } from '@/store/attendanceStore';
import { useAlertStore } from '@/store/alertStore';
import { useLeaveStore } from '@/store/leaveStore';
import { useIncidentStore } from '@/store/incidentStore';
import { useEmployeeStore } from '@/store/employeeStore';
import { useSiteStore } from '@/store/siteStore';

const attendanceData = [
  { site: 'Site A', Present: 12, Absent: 2, Late: 1 },
  { site: 'Site B', Present: 8, Absent: 1, Late: 2 },
  { site: 'Site C', Present: 15, Absent: 3, Late: 0 },
  { site: 'Site D', Present: 6, Absent: 0, Late: 1 },
  { site: 'Site E', Present: 10, Absent: 4, Late: 2 },
];

const activeShifts = [
  { id: 'SH001', employee: 'Ahmed Raza', site: 'City Bank HQ', start: '08:00', end: '16:00', status: 'active' as const },
  { id: 'SH002', employee: 'Bilal Khan', site: 'Gulberg Mall', start: '09:00', end: '17:00', status: 'active' as const },
  { id: 'SH003', employee: 'Farrukh Ali', site: 'DHA Warehouse', start: '10:00', end: '18:00', status: 'upcoming' as const },
  { id: 'SH004', employee: 'Zara Malik', site: 'Askari Tower', start: '12:00', end: '20:00', status: 'upcoming' as const },
];

const recentFailures = [
  { employee: 'Hassan Mir', site: 'Plaza Hotel', type: 'Face Not Matched', time: '09:14 AM' },
  { employee: 'Sara Ahmed', site: 'Expo Center', type: 'Outside Geofence', time: '10:32 AM' },
  { employee: 'Kamran Ali', site: 'Tech Park', type: 'Liveness Failed', time: '11:05 AM' },
];

const recentIncidents = [
  { title: 'Suspicious activity', employee: 'Usman Sheikh', site: 'City Bank HQ', severity: 'high' as const, time: '08:45 AM' },
  { title: 'Equipment damage', employee: 'Nadia Hasan', site: 'DHA Warehouse', severity: 'medium' as const, time: '11:20 AM' },
  { title: 'Unauthorized entry', employee: 'Tariq Mehmood', site: 'Gulberg Mall', severity: 'critical' as const, time: '12:01 PM' },
];

const colorMap: Record<string, { text: string; bg: string }> = {
  blue: { text: 'text-blue-600', bg: 'bg-blue-50' },
  green: { text: 'text-green-600', bg: 'bg-green-50' },
  red: { text: 'text-red-600', bg: 'bg-red-50' },
  amber: { text: 'text-amber-600', bg: 'bg-amber-50' },
};

const statusBadgeMap: Record<string, { text: string; bg: string; label: string }> = {
  active: { text: 'text-green-700', bg: 'bg-green-50', label: 'Active' },
  upcoming: { text: 'text-blue-700', bg: 'bg-blue-50', label: 'Upcoming' },
  failed: { text: 'text-red-700', bg: 'bg-red-50', label: 'Failed' },
  high: { text: 'text-orange-700', bg: 'bg-orange-50', label: 'High' },
  medium: { text: 'text-amber-700', bg: 'bg-amber-50', label: 'Medium' },
  critical: { text: 'text-red-700', bg: 'bg-red-50', label: 'Critical' },
};

function SummaryCard({ title, value, icon, color, trend }: { title: string; value: number; icon: React.ReactNode; color: string; trend?: { value: number; label: string } }) {
  const c = colorMap[color] || colorMap.blue;
  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
      <div className="flex items-center justify-between mb-3">
        <div className={`w-9 h-9 rounded-lg ${c.bg} flex items-center justify-center ${c.text}`}>{icon}</div>
        {trend && <span className="text-xs text-green-600 font-medium">+{trend.value} {trend.label}</span>}
      </div>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      <p className="text-xs text-gray-500 mt-1">{title}</p>
    </div>
  );
}

function StatusBadge({ variant, label }: { variant: string; label?: string }) {
  const config = statusBadgeMap[variant] || statusBadgeMap.active;
  return <span className={`px-2 py-0.5 text-[10px] font-semibold rounded ${config.bg} ${config.text} capitalize`}>{label || config.label}</span>;
}

export default function AdminDashboardPage() {
  const employees = useEmployeeStore((s) => s.employees);
  const sites = useSiteStore((s) => s.sites);
  const navigate = useNavigate();
  const shifts = useShiftStore((s) => s.shifts);
  const records = useAttendanceStore((s) => s.records);
  const alerts = useAlertStore((s) => s.alerts);
  const pendingLeaves = useLeaveStore((s) => s.getPendingLeaves)();
  const incidents = useIncidentStore((s) => s.incidents);

  const todayShifts = shifts.filter((s) => s.status === 'active');
  const checkedIn = records.filter((r) => r.checkInTime).length;
  const absent = records.filter((r) => r.status === 'absent').length;
  const pendingAlerts = alerts.filter((a) => a.status === 'pending').length;
  const missedAlerts = alerts.filter((a) => a.status === 'missed').length;
  const highIncidents = incidents.filter((i) => (i.severity === 'high' || i.severity === 'critical') && i.status !== 'resolved').length;

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-4">
        <SummaryCard title="Total Employees" value={employees.length} icon={<Users className="w-5 h-5" />} color="blue" trend={{ value: 8, label: 'this month' }} />
        <SummaryCard title="Active Sites" value={sites.filter((s) => s.status === 'active').length} icon={<MapPin className="w-5 h-5" />} color="green" />
        <SummaryCard title="Today's Shifts" value={todayShifts.length || 43} icon={<Clock className="w-5 h-5" />} color="blue" />
        <SummaryCard title="Checked In" value={checkedIn || 31} icon={<CheckCircle className="w-5 h-5" />} color="green" trend={{ value: 5, label: 'vs yesterday' }} />
        <SummaryCard title="Absent" value={absent || 7} icon={<XCircle className="w-5 h-5" />} color="red" />
        <SummaryCard title="Pending Alerts" value={pendingAlerts || 5} icon={<Bell className="w-5 h-5" />} color="amber" />
        <SummaryCard title="Missed Alerts" value={missedAlerts || 3} icon={<AlertTriangle className="w-5 h-5" />} color="red" />
        <SummaryCard title="Pending Leave Requests" value={pendingLeaves.length || 9} icon={<Calendar className="w-5 h-5" />} color="amber" />
        <SummaryCard title="High Severity Incidents" value={highIncidents || 2} icon={<ShieldAlert className="w-5 h-5" />} color="red" />
      </div>

      {/* Chart + Quick Actions */}
      <div className="grid grid-cols-3 gap-6">
        {/* Attendance Chart */}
        <div className="col-span-2 bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-900">Today's Attendance by Site</h2>
            <TrendingUp className="w-4 h-4 text-gray-400" />
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={attendanceData} barSize={20}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="site" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Legend />
              <Bar key="bar-present" dataKey="Present" fill="#10B981" radius={[4, 4, 0, 0]} />
              <Bar key="bar-absent" dataKey="Absent" fill="#EF4444" radius={[4, 4, 0, 0]} />
              <Bar key="bar-late" dataKey="Late" fill="#F59E0B" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Quick Actions */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <h2 className="font-semibold text-gray-900 mb-4">Quick Actions</h2>
          <div className="space-y-3">
            <button onClick={() => navigate('/admin/employees/new')} className="w-full flex items-center justify-start gap-2 px-4 py-2.5 bg-[#1E3A8A] text-white rounded-lg text-sm font-medium hover:bg-[#1E3A8A]/90 transition-colors">
              <UserPlus className="w-4 h-4" /> Add Employee
            </button>
            <button onClick={() => navigate('/admin/sites/new')} className="w-full flex items-center justify-start gap-2 px-4 py-2.5 border border-gray-200 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors">
              <MapPin className="w-4 h-4" /> Add Site
            </button>
            <button onClick={() => navigate('/admin/shifts/assign')} className="w-full flex items-center justify-start gap-2 px-4 py-2.5 border border-gray-200 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors">
              <Plus className="w-4 h-4" /> Assign Shift
            </button>
            <button className="w-full flex items-center justify-start gap-2 px-4 py-2.5 bg-secondary/10 text-secondary rounded-lg text-sm font-medium hover:bg-secondary/20 transition-colors">
              <Send className="w-4 h-4" /> Send Manual Alert
            </button>
          </div>
        </div>
      </div>

      {/* Active Shifts + Recent Failures */}
      <div className="grid grid-cols-2 gap-6">
        {/* Active Shifts */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="font-semibold text-gray-900">Active Shifts</h2>
            <button onClick={() => navigate('/admin/shifts')} className="text-xs text-[#1E3A8A] font-medium hover:underline">View all</button>
          </div>
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 text-xs text-gray-500 uppercase">
                <th className="px-4 py-2 text-left font-medium">Employee</th>
                <th className="px-4 py-2 text-left font-medium">Site</th>
                <th className="px-4 py-2 text-left font-medium">Time</th>
                <th className="px-4 py-2 text-left font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {activeShifts.map((s) => (
                <tr key={s.id} className="text-sm hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{s.employee}</td>
                  <td className="px-4 py-3 text-gray-600">{s.site}</td>
                  <td className="px-4 py-3 text-gray-600">{s.start}–{s.end}</td>
                  <td className="px-4 py-3"><StatusBadge variant={s.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Recent Failures + Incidents */}
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100">
              <h2 className="font-semibold text-gray-900">Recent Verification Failures</h2>
            </div>
            <div className="divide-y divide-gray-100">
              {recentFailures.map((f, i) => (
                <div key={i} className="px-5 py-3 flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center text-red-600 text-xs font-bold flex-shrink-0">
                    {f.employee[0]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900">{f.employee}</p>
                    <p className="text-xs text-gray-500">{f.site} · {f.time}</p>
                  </div>
                  <StatusBadge variant="failed" label={f.type} />
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100">
              <h2 className="font-semibold text-gray-900">Recent Incident Reports</h2>
            </div>
            <div className="divide-y divide-gray-100">
              {recentIncidents.map((inc, i) => (
                <div key={i} className="px-5 py-3 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900">{inc.title}</p>
                    <p className="text-xs text-gray-500">{inc.employee} · {inc.site} · {inc.time}</p>
                  </div>
                  <StatusBadge variant={inc.severity} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

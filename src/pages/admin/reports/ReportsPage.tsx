import { useState } from 'react';
import { Download, BarChart3, TrendingUp, PieChart } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { useAttendanceStore } from '@/store/attendanceStore';
import { useShiftStore } from '@/store/shiftStore';
import { exportToCSV } from '@/utils/csvExport';

const weekData = [{ day: 'Mon', present: 8, late: 1, absent: 1 }, { day: 'Tue', present: 9, late: 0, absent: 1 }, { day: 'Wed', present: 7, late: 2, absent: 1 }, { day: 'Thu', present: 8, late: 1, absent: 1 }, { day: 'Fri', present: 6, late: 1, absent: 3 }, { day: 'Sat', present: 5, late: 0, absent: 5 }];

export default function ReportsPage() {
  const records = useAttendanceStore((s) => s.records);
  const shifts = useShiftStore((s) => s.shifts);
  const [reportType, setReportType] = useState<'attendance' | 'shifts' | 'alerts'>('attendance');

  const handleExport = () => {
    if (reportType === 'attendance') exportToCSV(records as any, 'attendance_report', [{ key: 'date', label: 'Date' }, { key: 'employeeName', label: 'Employee' }, { key: 'siteName', label: 'Site' }, { key: 'checkInTime', label: 'Check In' }, { key: 'checkOutTime', label: 'Check Out' }, { key: 'totalHours', label: 'Hours' }, { key: 'status', label: 'Status' }]);
    else if (reportType === 'shifts') exportToCSV(shifts as any, 'shifts_report', [{ key: 'date', label: 'Date' }, { key: 'employeeName', label: 'Employee' }, { key: 'siteName', label: 'Site' }, { key: 'startTime', label: 'Start' }, { key: 'endTime', label: 'End' }, { key: 'totalHours', label: 'Hours' }, { key: 'status', label: 'Status' }]);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex gap-2">{(['attendance', 'shifts', 'alerts'] as const).map((t) => <button key={t} onClick={() => setReportType(t)} className={`px-4 py-2 rounded-lg text-sm font-medium capitalize transition-colors ${reportType === t ? 'bg-[#1E3A8A] text-white' : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'}`}>{t}</button>)}</div>
        <button onClick={handleExport} className="px-4 py-2 bg-[#1E3A8A] text-white rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-[#1E3A8A]/90"><Download className="w-4 h-4" />Export Report</button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {[{ icon: BarChart3, label: 'Total Records', value: records.length, color: 'text-blue-600', bg: 'bg-blue-50' }, { icon: TrendingUp, label: 'On-Time Rate', value: `${Math.round((records.filter((r) => r.status === 'present').length / Math.max(records.length, 1)) * 100)}%`, color: 'text-green-600', bg: 'bg-green-50' }, { icon: PieChart, label: 'Total Shifts', value: shifts.length, color: 'text-purple-600', bg: 'bg-purple-50' }].map(({ icon: Icon, label, value, color, bg }) => (
          <div key={label} className="bg-white rounded-xl border border-gray-200 shadow-sm p-5"><div className={`w-10 h-10 rounded-lg ${bg} flex items-center justify-center mb-3`}><Icon className={`w-5 h-5 ${color}`} /></div><p className="text-3xl font-bold text-gray-900">{value}</p><p className="text-sm text-gray-500">{label}</p></div>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="font-semibold text-gray-900 mb-4">Weekly Attendance Overview</h3>
        <div className="h-72"><ResponsiveContainer width="100%" height="100%"><BarChart data={weekData}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="day" /><YAxis /><Tooltip /><Bar dataKey="present" fill="#10B981" radius={[4, 4, 0, 0]} /><Bar dataKey="late" fill="#F59E0B" radius={[4, 4, 0, 0]} /><Bar dataKey="absent" fill="#EF4444" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div>
        <div className="flex justify-center gap-6 mt-4">{[{ label: 'Present', color: '#10B981' }, { label: 'Late', color: '#F59E0B' }, { label: 'Absent', color: '#EF4444' }].map((l) => <div key={l.label} className="flex items-center gap-2"><div className="w-3 h-3 rounded" style={{ backgroundColor: l.color }} /><span className="text-xs text-gray-600">{l.label}</span></div>)}</div>
      </div>
    </div>
  );
}

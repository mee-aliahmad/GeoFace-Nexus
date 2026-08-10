import { useEffect, useState } from 'react';
import {
  Download, FileText, Users, MapPin, AlertTriangle, Calendar, FileWarning, BarChart3, Loader2,
} from 'lucide-react';
import { api, downloadFile } from '@/lib/api';
import { useEmployeeStore } from '@/store/employeeStore';
import { useSiteStore } from '@/store/siteStore';

const reportTypes = [
  { id: 'daily', label: 'Daily Attendance Report', icon: <FileText className="w-6 h-6" />, desc: 'View all attendance records for a specific day', color: 'blue' },
  { id: 'monthly', label: 'Monthly Attendance Report', icon: <Calendar className="w-6 h-6" />, desc: 'Summarized monthly attendance with trends', color: 'blue' },
  { id: 'employee', label: 'Employee-wise Report', icon: <Users className="w-6 h-6" />, desc: 'Attendance history per individual employee', color: 'green' },
  { id: 'site', label: 'Site-wise Report', icon: <MapPin className="w-6 h-6" />, desc: 'Attendance and verification stats per site', color: 'green' },
  { id: 'alerts', label: 'Missed Alert Report', icon: <AlertTriangle className="w-6 h-6" />, desc: 'All missed and failed session alert records', color: 'amber' },
  { id: 'leave', label: 'Leave Report', icon: <Calendar className="w-6 h-6" />, desc: 'Leave requests, approvals, and rejections', color: 'amber' },
  { id: 'incident', label: 'Incident Report', icon: <FileWarning className="w-6 h-6" />, desc: 'All incident reports filtered by severity', color: 'red' },
];

const colorMap: Record<string, string> = {
  blue: 'bg-blue-50 border-blue-200 text-blue-600',
  green: 'bg-green-50 border-green-200 text-green-600',
  amber: 'bg-amber-50 border-amber-200 text-amber-600',
  red: 'bg-red-50 border-red-200 text-red-600',
};

interface ReportPreview {
  type: string;
  title: string;
  columns: string[];
  rows: string[][];
  totalRows: number;
  truncated: boolean;
  filters: string;
}

export default function ReportsPage() {
  const [selected, setSelected] = useState('daily');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [employee, setEmployee] = useState('');
  const [site, setSite] = useState('');

  const [report, setReport] = useState<ReportPreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState<'csv' | 'pdf' | null>(null);

  // Real options rather than hardcoded names, so a filter can never name an
  // employee or site that does not exist.
  const employees = useEmployeeStore((s) => s.employees);
  const sites = useSiteStore((s) => s.sites);

  const currentReport = reportTypes.find((r) => r.id === selected);

  /** Shared by the preview and both exports so they cannot diverge. */
  const query = () => {
    const params = new URLSearchParams();
    if (dateFrom) params.set('date_from', dateFrom);
    if (dateTo) params.set('date_to', dateTo);
    if (employee) params.set('employee_id', employee);
    if (site) params.set('site_id', site);
    return params.toString();
  };

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    const suffix = query();
    void api.get<ReportPreview>(`/reports/${selected}${suffix ? `?${suffix}` : ''}`).then((result) => {
      if (cancelled) return;
      setLoading(false);
      if (result.success && result.data) setReport(result.data);
      else {
        setReport(null);
        setError(result.error ?? 'Could not build this report');
      }
    });
    return () => { cancelled = true; };
  }, [selected, dateFrom, dateTo, employee, site]);

  const handleExport = async (format: 'csv' | 'pdf') => {
    setExporting(format);
    setError('');
    const suffix = query();
    const result = await downloadFile(
      `/reports/${selected}/export?format=${format}${suffix ? `&${suffix}` : ''}`,
      `geoface-${selected}.${format}`,
    );
    setExporting(null);
    if (!result.success) setError(result.error ?? 'Export failed');
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-4">
        {reportTypes.map((r) => (
          <button
            key={r.id}
            onClick={() => setSelected(r.id)}
            className={`p-4 rounded-xl border text-left transition-all ${selected === r.id ? 'ring-2 ring-[#1E3A8A] border-[#1E3A8A] bg-blue-50' : 'bg-white border-gray-200 hover:border-gray-300'}`}
          >
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center mb-3 border ${colorMap[r.color]}`}>
              {r.icon}
            </div>
            <p className="text-sm font-semibold text-gray-900">{r.label}</p>
            <p className="text-xs text-gray-500 mt-1">{r.desc}</p>
          </button>
        ))}
      </div>

      {/* Filters + Generate */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#1E3A8A]" />
            <h3 className="font-semibold text-gray-900">{currentReport?.label}</h3>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => handleExport('csv')}
              disabled={exporting !== null}
              className="inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium h-10 px-4 border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              {exporting === 'csv' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              Export CSV
            </button>
            <button
              onClick={() => handleExport('pdf')}
              disabled={exporting !== null}
              className="inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium h-10 px-4 bg-[#1E3A8A] text-white hover:bg-[#1E3A8A]/90 disabled:opacity-50"
            >
              {exporting === 'pdf' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              Export PDF
            </button>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-4 mb-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">From Date</label>
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">To Date</label>
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Employee (Optional)</label>
            <select value={employee} onChange={(e) => setEmployee(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
              <option value="">All Employees</option>
              {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Site (Optional)</label>
            <select value={site} onChange={(e) => setSite(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
              <option value="">All Sites</option>
              {sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Preview table */}
        <div className="border border-gray-200 rounded-xl overflow-hidden">
          <div className="bg-gray-50 px-4 py-3 border-b border-gray-200 flex items-center justify-between">
            <p className="text-sm font-medium text-gray-700">
              Report Preview — {currentReport?.label}
            </p>
            {loading && <Loader2 className="w-4 h-4 animate-spin text-gray-400" />}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200 text-xs text-gray-500 uppercase">
                  {(report?.columns ?? []).map((h) => (
                    <th key={h} className="px-4 py-2.5 text-left font-medium whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {report?.rows.map((row, i) => (
                  <tr key={i} className="text-sm hover:bg-gray-50">
                    {row.map((cell, j) => (
                      <td key={j} className="px-4 py-2.5 text-gray-700 whitespace-nowrap">{cell}</td>
                    ))}
                  </tr>
                ))}
                {!loading && report?.rows.length === 0 && (
                  <tr>
                    <td colSpan={Math.max(1, report.columns.length)} className="px-4 py-10 text-center text-sm text-gray-400">
                      No records match these filters
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 bg-gray-50 border-t border-gray-200 text-xs text-gray-500">
            {report
              ? report.truncated
                ? `Showing the first ${report.rows.length} of ${report.totalRows} rows. Export for the complete report.`
                : `${report.totalRows} row${report.totalRows === 1 ? '' : 's'} · ${report.filters}`
              : 'Building report...'}
          </div>
        </div>
      </div>
    </div>
  );
}

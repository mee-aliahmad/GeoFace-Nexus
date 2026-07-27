import React, { useState } from "react";
import { Download, FileText, Users, MapPin, AlertTriangle, Calendar, FileWarning, BarChart3 } from "lucide-react";
import { AdminButton } from "../ui/AdminButton";

const reportTypes = [
  { id: "daily", label: "Daily Attendance Report", icon: <FileText className="w-6 h-6" />, desc: "View all attendance records for a specific day", color: "blue" },
  { id: "monthly", label: "Monthly Attendance Report", icon: <Calendar className="w-6 h-6" />, desc: "Summarized monthly attendance with trends", color: "blue" },
  { id: "employee", label: "Employee-wise Report", icon: <Users className="w-6 h-6" />, desc: "Attendance history per individual employee", color: "green" },
  { id: "site", label: "Site-wise Report", icon: <MapPin className="w-6 h-6" />, desc: "Attendance and verification stats per site", color: "green" },
  { id: "alerts", label: "Missed Alert Report", icon: <AlertTriangle className="w-6 h-6" />, desc: "All missed and failed session alert records", color: "amber" },
  { id: "leave", label: "Leave Report", icon: <Calendar className="w-6 h-6" />, desc: "Leave requests, approvals, and rejections", color: "amber" },
  { id: "incident", label: "Incident Report", icon: <FileWarning className="w-6 h-6" />, desc: "All incident reports filtered by severity", color: "red" },
];

const colorMap: Record<string, string> = {
  blue: "bg-blue-50 border-blue-200 text-blue-600",
  green: "bg-green-50 border-green-200 text-green-600",
  amber: "bg-amber-50 border-amber-200 text-amber-600",
  red: "bg-red-50 border-red-200 text-red-600",
};

export function ReportsScreen() {
  const [selected, setSelected] = useState("daily");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [employee, setEmployee] = useState("");
  const [site, setSite] = useState("");

  const currentReport = reportTypes.find(r => r.id === selected);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-4">
        {reportTypes.map(r => (
          <button
            key={r.id}
            onClick={() => setSelected(r.id)}
            className={`p-4 rounded-xl border text-left transition-all ${selected === r.id ? "ring-2 ring-[#1E3A8A] border-[#1E3A8A] bg-blue-50" : "bg-white border-gray-200 hover:border-gray-300"}`}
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
            <AdminButton variant="outline" icon={<Download className="w-4 h-4" />}>Export CSV</AdminButton>
            <AdminButton variant="primary" icon={<Download className="w-4 h-4" />}>Export PDF</AdminButton>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-4 mb-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">From Date</label>
            <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">To Date</label>
            <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Employee (Optional)</label>
            <select value={employee} onChange={e => setEmployee(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
              <option value="">All Employees</option>
              {["Ahmed Raza", "Bilal Khan", "Farrukh Ali", "Zara Malik"].map(e => <option key={e}>{e}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Site (Optional)</label>
            <select value={site} onChange={e => setSite(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
              <option value="">All Sites</option>
              {["City Bank HQ", "Gulberg Mall", "DHA Warehouse", "Askari Tower"].map(s => <option key={s}>{s}</option>)}
            </select>
          </div>
        </div>

        {/* Preview table */}
        <div className="border border-gray-200 rounded-xl overflow-hidden">
          <div className="bg-gray-50 px-4 py-3 border-b border-gray-200">
            <p className="text-sm font-medium text-gray-700">Report Preview — {currentReport?.label}</p>
          </div>
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200 text-xs text-gray-500 uppercase">
                {["Employee", "Date", "Site", "Check-In", "Check-Out", "Hours", "Status"].map(h => (
                  <th key={h} className="px-4 py-2.5 text-left font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {[
                ["Ahmed Raza", "2025-06-12", "City Bank HQ", "08:02", "16:05", "8.0h", "Present"],
                ["Bilal Khan", "2025-06-12", "Gulberg Mall", "09:15", "—", "—", "Present"],
                ["Farrukh Ali", "2025-06-12", "DHA Warehouse", "08:45", "—", "—", "Late"],
                ["Zara Malik", "2025-06-12", "Askari Tower", "—", "—", "—", "Absent"],
              ].map((row, i) => (
                <tr key={i} className="text-sm hover:bg-gray-50">
                  {row.map((cell, j) => <td key={j} className="px-4 py-2.5 text-gray-700">{cell}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="px-4 py-3 bg-gray-50 border-t border-gray-200 text-xs text-gray-500">
            Showing sample data. Apply filters and export for complete report.
          </div>
        </div>
      </div>
    </div>
  );
}

import React, { useState } from "react";
import { Plus, Zap, Eye, Edit, X } from "lucide-react";
import { FilterBar } from "../ui/FilterBar";
import { AdminStatusBadge } from "../ui/AdminStatusBadge";
import { AdminButton } from "../ui/AdminButton";

const shifts = [
  { id: "SH001", employee: "Ahmed Raza", site: "City Bank HQ", date: "2025-06-12", start: "08:00", end: "16:00", hours: 8, alerts: 3, status: "active" as const },
  { id: "SH002", employee: "Bilal Khan", site: "Gulberg Mall", date: "2025-06-12", start: "09:00", end: "17:00", hours: 8, alerts: 2, status: "active" as const },
  { id: "SH003", employee: "Farrukh Ali", site: "DHA Warehouse", date: "2025-06-12", start: "16:00", end: "00:00", hours: 8, alerts: 0, status: "upcoming" as const },
  { id: "SH004", employee: "Zara Malik", site: "Askari Tower", date: "2025-06-11", start: "08:00", end: "16:00", hours: 8, alerts: 1, status: "completed" as const },
  { id: "SH005", employee: "Hassan Mir", site: "Plaza Hotel", date: "2025-06-11", start: "14:00", end: "22:00", hours: 8, alerts: 4, status: "missed" as const },
  { id: "SH006", employee: "Sara Ahmed", site: "Expo Center", date: "2025-06-12", start: "07:00", end: "15:00", hours: 8, alerts: 2, status: "active" as const },
];

export function ShiftManagementScreen({ onNavigate }: { onNavigate: (s: any) => void }) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const filtered = shifts.filter(s =>
    (!search || s.employee.toLowerCase().includes(search.toLowerCase()) || s.site.toLowerCase().includes(search.toLowerCase())) &&
    (!statusFilter || s.status === statusFilter)
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <p className="text-sm text-gray-500">{shifts.length} shifts today</p>
        <div className="flex gap-3">
          <AdminButton variant="outline" icon={<Zap className="w-4 h-4" />}>Generate Alerts</AdminButton>
          <AdminButton variant="primary" icon={<Plus className="w-4 h-4" />} onClick={() => onNavigate("assign-shift")}>Assign New Shift</AdminButton>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-100">
          <FilterBar
            search={{ value: search, onChange: setSearch, placeholder: "Search employee or site..." }}
            filters={[
              { key: "status", placeholder: "All Status", value: statusFilter, onChange: setStatusFilter, options: [{ label: "Active", value: "active" }, { label: "Upcoming", value: "upcoming" }, { label: "Completed", value: "completed" }, { label: "Missed", value: "missed" }] },
            ]}
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 text-xs text-gray-500 uppercase border-b border-gray-100">
                {["Shift ID", "Employee", "Site", "Date", "Start", "End", "Hours", "Alerts", "Status", "Actions"].map(h => (
                  <th key={h} className="px-4 py-3 text-left font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map(s => (
                <tr key={s.id} className="text-sm hover:bg-gray-50">
                  <td className="px-4 py-3 font-mono text-xs text-gray-500">{s.id}</td>
                  <td className="px-4 py-3 font-medium text-gray-900">{s.employee}</td>
                  <td className="px-4 py-3 text-gray-600">{s.site}</td>
                  <td className="px-4 py-3 text-gray-600">{s.date}</td>
                  <td className="px-4 py-3 text-gray-600">{s.start}</td>
                  <td className="px-4 py-3 text-gray-600">{s.end}</td>
                  <td className="px-4 py-3 text-gray-900 font-medium">{s.hours}h</td>
                  <td className="px-4 py-3">
                    <span className={`font-medium ${s.alerts > 0 ? "text-amber-600" : "text-gray-400"}`}>{s.alerts}</span>
                  </td>
                  <td className="px-4 py-3"><AdminStatusBadge variant={s.status} /></td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button className="p-1.5 rounded-lg hover:bg-blue-50 text-gray-500 hover:text-blue-600"><Eye className="w-4 h-4" /></button>
                      <button className="p-1.5 rounded-lg hover:bg-amber-50 text-gray-500 hover:text-amber-600"><Edit className="w-4 h-4" /></button>
                      <button className="p-1.5 rounded-lg hover:bg-red-50 text-gray-500 hover:text-red-600"><X className="w-4 h-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

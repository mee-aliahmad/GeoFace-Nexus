import React, { useState } from "react";
import { Eye } from "lucide-react";
import { FilterBar } from "../ui/FilterBar";
import { AdminStatusBadge } from "../ui/AdminStatusBadge";

const incidents = [
  { id: "INC001", title: "Suspicious Activity Near Entrance", employee: "Ahmed Raza", site: "City Bank HQ", datetime: "2025-06-12 08:45", severity: "high" as const, status: "under-review" as const },
  { id: "INC002", title: "Equipment Malfunction", employee: "Nadia Hasan", site: "DHA Warehouse", datetime: "2025-06-12 11:20", severity: "medium" as const, status: "submitted" as const },
  { id: "INC003", title: "Unauthorized Entry Attempt", employee: "Tariq Mehmood", site: "Gulberg Mall", datetime: "2025-06-12 12:01", severity: "critical" as const, status: "under-review" as const },
  { id: "INC004", title: "Minor Slip and Fall", employee: "Zara Malik", site: "Askari Tower", datetime: "2025-06-11 15:30", severity: "low" as const, status: "resolved" as const },
  { id: "INC005", title: "Fire Alarm Triggered", employee: "Bilal Khan", site: "Gulberg Mall", datetime: "2025-06-11 09:15", severity: "high" as const, status: "resolved" as const },
  { id: "INC006", title: "CCTV Camera Damaged", employee: "Kamran Ali", site: "Tech Park", datetime: "2025-06-10 14:20", severity: "medium" as const, status: "submitted" as const },
];

export function IncidentReportsAdminScreen({ onNavigate }: { onNavigate: (s: any) => void }) {
  const [search, setSearch] = useState("");
  const [severityFilter, setSeverityFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const filtered = incidents.filter(i =>
    (!search || i.title.toLowerCase().includes(search.toLowerCase()) || i.employee.toLowerCase().includes(search.toLowerCase())) &&
    (!severityFilter || i.severity === severityFilter) &&
    (!statusFilter || i.status === statusFilter)
  );

  return (
    <div>
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-100">
          <FilterBar
            search={{ value: search, onChange: setSearch, placeholder: "Search incidents..." }}
            filters={[
              { key: "severity", placeholder: "All Severity", value: severityFilter, onChange: setSeverityFilter, options: [{ label: "Low", value: "low" }, { label: "Medium", value: "medium" }, { label: "High", value: "high" }, { label: "Critical", value: "critical" }] },
              { key: "status", placeholder: "All Status", value: statusFilter, onChange: setStatusFilter, options: [{ label: "Submitted", value: "submitted" }, { label: "Under Review", value: "under-review" }, { label: "Resolved", value: "resolved" }] },
            ]}
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 text-xs text-gray-500 uppercase border-b border-gray-100">
                {["Title", "Employee", "Site", "Date/Time", "Severity", "Status", "Actions"].map(h => (
                  <th key={h} className="px-4 py-3 text-left font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map(inc => (
                <tr key={inc.id} className="text-sm hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{inc.title}</td>
                  <td className="px-4 py-3 text-gray-600">{inc.employee}</td>
                  <td className="px-4 py-3 text-gray-600">{inc.site}</td>
                  <td className="px-4 py-3 text-gray-500 text-xs">{inc.datetime}</td>
                  <td className="px-4 py-3"><AdminStatusBadge variant={inc.severity} /></td>
                  <td className="px-4 py-3"><AdminStatusBadge variant={inc.status} /></td>
                  <td className="px-4 py-3">
                    <button onClick={() => onNavigate("incident-detail")} className="p-1.5 rounded-lg hover:bg-blue-50 text-gray-500 hover:text-blue-600"><Eye className="w-4 h-4" /></button>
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

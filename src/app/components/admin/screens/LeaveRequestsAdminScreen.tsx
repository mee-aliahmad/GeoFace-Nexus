import React, { useState } from "react";
import { Eye, CheckCircle, XCircle } from "lucide-react";
import { FilterBar } from "../ui/FilterBar";
import { AdminStatusBadge } from "../ui/AdminStatusBadge";

const requests = [
  { id: "LV001", name: "Ahmed Raza", empId: "EMP001", site: "City Bank HQ", date: "2025-06-15", type: "Sick Leave", reason: "Fever and body pain", status: "pending" as const, remarks: "" },
  { id: "LV002", name: "Bilal Khan", empId: "EMP002", site: "Gulberg Mall", date: "2025-06-18", type: "Casual Leave", reason: "Family event", status: "approved" as const, remarks: "Approved by HR" },
  { id: "LV003", name: "Farrukh Ali", empId: "EMP003", site: "DHA Warehouse", date: "2025-06-20", type: "Annual Leave", reason: "Vacation", status: "rejected" as const, remarks: "Short staffed on that date" },
  { id: "LV004", name: "Zara Malik", empId: "EMP004", site: "Askari Tower", date: "2025-06-14", type: "Emergency Leave", reason: "Medical emergency in family", status: "pending" as const, remarks: "" },
  { id: "LV005", name: "Hassan Mir", empId: "EMP005", site: "Plaza Hotel", date: "2025-06-22", type: "Sick Leave", reason: "Doctor appointment", status: "pending" as const, remarks: "" },
];

export function LeaveRequestsAdminScreen({ onNavigate }: { onNavigate: (s: any) => void }) {
  const [statusFilter, setStatusFilter] = useState("");
  const [data, setData] = useState(requests);

  const filtered = data.filter(r => !statusFilter || r.status === statusFilter);

  const updateStatus = (id: string, status: "approved" | "rejected") => {
    setData(d => d.map(r => r.id === id ? { ...r, status } : r));
  };

  return (
    <div>
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-100">
          <FilterBar
            filters={[{ key: "status", placeholder: "All Requests", value: statusFilter, onChange: setStatusFilter, options: [{ label: "Pending", value: "pending" }, { label: "Approved", value: "approved" }, { label: "Rejected", value: "rejected" }] }]}
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 text-xs text-gray-500 uppercase border-b border-gray-100">
                {["Employee", "ID", "Site", "Leave Date", "Type", "Reason", "Status", "Remarks", "Actions"].map(h => (
                  <th key={h} className="px-4 py-3 text-left font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map(r => (
                <tr key={r.id} className="text-sm hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{r.name}</td>
                  <td className="px-4 py-3 font-mono text-xs text-gray-500">{r.empId}</td>
                  <td className="px-4 py-3 text-gray-600">{r.site}</td>
                  <td className="px-4 py-3 text-gray-600">{r.date}</td>
                  <td className="px-4 py-3 text-gray-600">{r.type}</td>
                  <td className="px-4 py-3 text-gray-600 max-w-xs truncate">{r.reason}</td>
                  <td className="px-4 py-3"><AdminStatusBadge variant={r.status} /></td>
                  <td className="px-4 py-3 text-xs text-gray-500">{r.remarks || "—"}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button onClick={() => onNavigate("leave-detail")} className="p-1.5 rounded-lg hover:bg-blue-50 text-gray-500 hover:text-blue-600"><Eye className="w-4 h-4" /></button>
                      {r.status === "pending" && <>
                        <button onClick={() => updateStatus(r.id, "approved")} className="p-1.5 rounded-lg hover:bg-green-50 text-gray-500 hover:text-green-600"><CheckCircle className="w-4 h-4" /></button>
                        <button onClick={() => updateStatus(r.id, "rejected")} className="p-1.5 rounded-lg hover:bg-red-50 text-gray-500 hover:text-red-600"><XCircle className="w-4 h-4" /></button>
                      </>}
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

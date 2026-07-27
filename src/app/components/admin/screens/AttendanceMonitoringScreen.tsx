import React, { useState } from "react";
import { Eye } from "lucide-react";
import { FilterBar } from "../ui/FilterBar";
import { AdminStatusBadge } from "../ui/AdminStatusBadge";

const records = [
  { id: 1, name: "Ahmed Raza", empId: "EMP001", site: "City Bank HQ", date: "2025-06-12", checkIn: "08:02", checkOut: "16:05", hours: "8.0", location: "verified", face: "verified", liveness: "verified", status: "present" as const },
  { id: 2, name: "Bilal Khan", empId: "EMP002", site: "Gulberg Mall", date: "2025-06-12", checkIn: "09:15", checkOut: "—", hours: "—", location: "verified", face: "verified", liveness: "verified", status: "present" as const },
  { id: 3, name: "Farrukh Ali", empId: "EMP003", site: "DHA Warehouse", date: "2025-06-12", checkIn: "08:45", checkOut: "—", hours: "—", location: "outside-geofence", face: "verified", liveness: "verified", status: "late" as const },
  { id: 4, name: "Zara Malik", empId: "EMP004", site: "Askari Tower", date: "2025-06-12", checkIn: "—", checkOut: "—", hours: "—", location: "—", face: "—", liveness: "—", status: "absent" as const },
  { id: 5, name: "Hassan Mir", empId: "EMP005", site: "Plaza Hotel", date: "2025-06-12", checkIn: "09:10", checkOut: "—", hours: "—", location: "verified", face: "face-not-matched", liveness: "verified", status: "failed" as const },
  { id: 6, name: "Sara Ahmed", empId: "EMP006", site: "Expo Center", date: "2025-06-12", checkIn: "07:00", checkOut: "15:02", hours: "8.0", location: "verified", face: "verified", liveness: "liveness-failed", status: "failed" as const },
  { id: 7, name: "Kamran Ali", empId: "EMP007", site: "Tech Park", date: "2025-06-12", checkIn: "10:00", checkOut: "18:01", hours: "8.0", location: "verified", face: "verified", liveness: "verified", status: "completed" as const },
];

type VerifStatus = "verified" | "outside-geofence" | "face-not-matched" | "liveness-failed" | "—";

function VerifBadge({ val }: { val: VerifStatus }) {
  if (val === "—") return <span className="text-gray-400 text-xs">—</span>;
  if (val === "verified") return <AdminStatusBadge variant="verified" />;
  return <AdminStatusBadge variant={val as any} />;
}

export function AttendanceMonitoringScreen({ onNavigate }: { onNavigate: (s: any) => void }) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const filtered = records.filter(r =>
    (!search || r.name.toLowerCase().includes(search.toLowerCase())) &&
    (!statusFilter || r.status === statusFilter)
  );

  return (
    <div>
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-100">
          <FilterBar
            search={{ value: search, onChange: setSearch, placeholder: "Search employee..." }}
            filters={[
              { key: "status", placeholder: "All Status", value: statusFilter, onChange: setStatusFilter, options: [{ label: "Present", value: "present" }, { label: "Absent", value: "absent" }, { label: "Late", value: "late" }, { label: "Completed", value: "completed" }, { label: "Failed", value: "failed" }] },
            ]}
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 text-xs text-gray-500 uppercase border-b border-gray-100">
                {["Employee", "ID", "Site", "Date", "Check-In", "Check-Out", "Hours", "Location", "Face", "Liveness", "Status", ""].map((h, i) => (
                  <th key={i} className="px-3 py-3 text-left font-medium whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map(r => (
                <tr key={r.id} className="text-sm hover:bg-gray-50">
                  <td className="px-3 py-3 font-medium text-gray-900 whitespace-nowrap">{r.name}</td>
                  <td className="px-3 py-3 font-mono text-xs text-gray-500">{r.empId}</td>
                  <td className="px-3 py-3 text-gray-600 whitespace-nowrap">{r.site}</td>
                  <td className="px-3 py-3 text-gray-600">{r.date}</td>
                  <td className="px-3 py-3 text-gray-600">{r.checkIn}</td>
                  <td className="px-3 py-3 text-gray-600">{r.checkOut}</td>
                  <td className="px-3 py-3 text-gray-600">{r.hours}</td>
                  <td className="px-3 py-3"><VerifBadge val={r.location as VerifStatus} /></td>
                  <td className="px-3 py-3"><VerifBadge val={r.face as VerifStatus} /></td>
                  <td className="px-3 py-3"><VerifBadge val={r.liveness as VerifStatus} /></td>
                  <td className="px-3 py-3"><AdminStatusBadge variant={r.status} /></td>
                  <td className="px-3 py-3">
                    <button onClick={() => onNavigate("attendance-detail")} className="p-1.5 rounded-lg hover:bg-blue-50 text-gray-500 hover:text-blue-600"><Eye className="w-4 h-4" /></button>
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

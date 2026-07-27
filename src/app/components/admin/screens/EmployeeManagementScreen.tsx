import React, { useState } from "react";
import { UserPlus, Download, Eye, Edit, UserX } from "lucide-react";
import { FilterBar } from "../ui/FilterBar";
import { AdminStatusBadge } from "../ui/AdminStatusBadge";
import { AdminButton } from "../ui/AdminButton";

const employees = [
  { id: "EMP001", name: "Ahmed Raza", role: "Security Guard", phone: "0300-1234567", site: "City Bank HQ", faceEnrolled: true, status: "active" as const },
  { id: "EMP002", name: "Bilal Khan", role: "Senior Guard", phone: "0301-2345678", site: "Gulberg Mall", faceEnrolled: true, status: "active" as const },
  { id: "EMP003", name: "Farrukh Ali", role: "Supervisor", phone: "0333-3456789", site: "DHA Warehouse", faceEnrolled: false, status: "active" as const },
  { id: "EMP004", name: "Zara Malik", role: "Field Officer", phone: "0321-4567890", site: "Askari Tower", faceEnrolled: true, status: "active" as const },
  { id: "EMP005", name: "Hassan Mir", role: "Security Guard", phone: "0345-5678901", site: "Plaza Hotel", faceEnrolled: false, status: "inactive" as const },
  { id: "EMP006", name: "Sara Ahmed", role: "Site Supervisor", phone: "0311-6789012", site: "Expo Center", faceEnrolled: true, status: "active" as const },
  { id: "EMP007", name: "Kamran Ali", role: "Security Guard", phone: "0312-7890123", site: "Tech Park", faceEnrolled: true, status: "active" as const },
  { id: "EMP008", name: "Nadia Hasan", role: "Field Officer", phone: "0323-8901234", site: "DHA Warehouse", faceEnrolled: false, status: "active" as const },
];

interface EmployeeManagementScreenProps {
  onNavigate: (screen: any) => void;
}

export function EmployeeManagementScreen({ onNavigate }: EmployeeManagementScreenProps) {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [faceFilter, setFaceFilter] = useState("");

  const filtered = employees.filter(e => {
    const matchSearch = !search || e.name.toLowerCase().includes(search.toLowerCase()) || e.id.toLowerCase().includes(search.toLowerCase());
    const matchRole = !roleFilter || e.role === roleFilter;
    const matchStatus = !statusFilter || e.status === statusFilter;
    const matchFace = !faceFilter || (faceFilter === "enrolled" ? e.faceEnrolled : !e.faceEnrolled);
    return matchSearch && matchRole && matchStatus && matchFace;
  });

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <p className="text-sm text-gray-500">{employees.length} total employees</p>
        </div>
        <div className="flex gap-3">
          <AdminButton variant="outline" icon={<Download className="w-4 h-4" />}>Export</AdminButton>
          <AdminButton variant="primary" icon={<UserPlus className="w-4 h-4" />} onClick={() => onNavigate("add-employee")}>Add Employee</AdminButton>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-100">
          <FilterBar
            search={{ value: search, onChange: setSearch, placeholder: "Search by name or employee ID..." }}
            filters={[
              { key: "role", placeholder: "All Roles", value: roleFilter, onChange: setRoleFilter, options: [{ label: "Security Guard", value: "Security Guard" }, { label: "Senior Guard", value: "Senior Guard" }, { label: "Supervisor", value: "Supervisor" }, { label: "Field Officer", value: "Field Officer" }, { label: "Site Supervisor", value: "Site Supervisor" }] },
              { key: "status", placeholder: "All Status", value: statusFilter, onChange: setStatusFilter, options: [{ label: "Active", value: "active" }, { label: "Inactive", value: "inactive" }] },
              { key: "face", placeholder: "Face Status", value: faceFilter, onChange: setFaceFilter, options: [{ label: "Enrolled", value: "enrolled" }, { label: "Not Enrolled", value: "not-enrolled" }] },
            ]}
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 text-xs text-gray-500 uppercase border-b border-gray-100">
                {["Emp ID", "Name", "Role", "Phone", "Assigned Site", "Face", "Status", "Actions"].map(h => (
                  <th key={h} className="px-4 py-3 text-left font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map(e => (
                <tr key={e.id} className="text-sm hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 font-mono text-xs text-gray-500">{e.id}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-[#1E3A8A]/10 flex items-center justify-center text-[#1E3A8A] text-xs font-semibold">{e.name[0]}</div>
                      <span className="font-medium text-gray-900">{e.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{e.role}</td>
                  <td className="px-4 py-3 text-gray-600">{e.phone}</td>
                  <td className="px-4 py-3 text-gray-600">{e.site}</td>
                  <td className="px-4 py-3"><AdminStatusBadge variant={e.faceEnrolled ? "enrolled" : "not-enrolled"} /></td>
                  <td className="px-4 py-3"><AdminStatusBadge variant={e.status} /></td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button className="p-1.5 rounded-lg hover:bg-blue-50 text-gray-500 hover:text-blue-600" title="View"><Eye className="w-4 h-4" /></button>
                      <button onClick={() => onNavigate("add-employee")} className="p-1.5 rounded-lg hover:bg-amber-50 text-gray-500 hover:text-amber-600" title="Edit"><Edit className="w-4 h-4" /></button>
                      <button onClick={() => onNavigate("face-enrollment")} className="p-1.5 rounded-lg hover:bg-green-50 text-gray-500 hover:text-green-600 text-xs font-medium px-2">Face</button>
                      <button className="p-1.5 rounded-lg hover:bg-red-50 text-gray-500 hover:text-red-600" title="Deactivate"><UserX className="w-4 h-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div className="py-16 text-center text-gray-400">
              <p className="text-sm">No employees found matching filters.</p>
            </div>
          )}
        </div>
        <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
          <span>Showing {filtered.length} of {employees.length} employees</span>
          <div className="flex gap-2">
            <button className="px-3 py-1 border border-gray-200 rounded-lg hover:bg-gray-50">Prev</button>
            <button className="px-3 py-1 bg-[#1E3A8A] text-white rounded-lg">1</button>
            <button className="px-3 py-1 border border-gray-200 rounded-lg hover:bg-gray-50">Next</button>
          </div>
        </div>
      </div>
    </div>
  );
}

import React, { useState } from "react";
import { Plus, Map, Eye, Edit, Trash2 } from "lucide-react";
import { FilterBar } from "../ui/FilterBar";
import { AdminStatusBadge } from "../ui/AdminStatusBadge";
import { AdminButton } from "../ui/AdminButton";

const sites = [
  { id: "S001", name: "City Bank HQ", address: "Mall Road, Lahore", lat: 31.5204, lng: 74.3587, radius: 100, employees: 5, status: "active" as const },
  { id: "S002", name: "Gulberg Mall", address: "Gulberg III, Lahore", lat: 31.5012, lng: 74.3428, radius: 150, employees: 8, status: "active" as const },
  { id: "S003", name: "DHA Warehouse", address: "DHA Phase 6, Lahore", lat: 31.4739, lng: 74.4116, radius: 200, employees: 3, status: "active" as const },
  { id: "S004", name: "Askari Tower", address: "Askari 11, Rawalpindi", lat: 33.6844, lng: 73.0479, radius: 80, employees: 6, status: "active" as const },
  { id: "S005", name: "Plaza Hotel", address: "Shahrah-e-Quaid, Karachi", lat: 24.8607, lng: 67.0011, radius: 120, employees: 4, status: "inactive" as const },
  { id: "S006", name: "Expo Center", address: "Johar Town, Lahore", lat: 31.4629, lng: 74.2688, radius: 300, employees: 12, status: "active" as const },
];

export function SitesGeofencesScreen({ onNavigate }: { onNavigate: (s: any) => void }) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const filtered = sites.filter(s =>
    (!search || s.name.toLowerCase().includes(search.toLowerCase())) &&
    (!statusFilter || s.status === statusFilter)
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <p className="text-sm text-gray-500">{sites.length} total sites</p>
        <div className="flex gap-3">
          <AdminButton variant="outline" icon={<Map className="w-4 h-4" />}>View on Map</AdminButton>
          <AdminButton variant="primary" icon={<Plus className="w-4 h-4" />} onClick={() => onNavigate("add-site")}>Add New Site</AdminButton>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-100">
          <FilterBar
            search={{ value: search, onChange: setSearch, placeholder: "Search sites..." }}
            filters={[{ key: "status", placeholder: "All Status", value: statusFilter, onChange: setStatusFilter, options: [{ label: "Active", value: "active" }, { label: "Inactive", value: "inactive" }] }]}
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 text-xs text-gray-500 uppercase border-b border-gray-100">
                {["Site Name", "Address", "Coordinates", "Radius", "Employees", "Status", "Actions"].map(h => (
                  <th key={h} className="px-4 py-3 text-left font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map(s => (
                <tr key={s.id} className="text-sm hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 font-medium text-gray-900">{s.name}</td>
                  <td className="px-4 py-3 text-gray-600 max-w-xs truncate">{s.address}</td>
                  <td className="px-4 py-3 font-mono text-xs text-gray-500">{s.lat.toFixed(4)}, {s.lng.toFixed(4)}</td>
                  <td className="px-4 py-3 text-gray-600">{s.radius}m</td>
                  <td className="px-4 py-3 text-gray-900 font-medium">{s.employees}</td>
                  <td className="px-4 py-3"><AdminStatusBadge variant={s.status} /></td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button className="p-1.5 rounded-lg hover:bg-blue-50 text-gray-500 hover:text-blue-600"><Eye className="w-4 h-4" /></button>
                      <button onClick={() => onNavigate("add-site")} className="p-1.5 rounded-lg hover:bg-amber-50 text-gray-500 hover:text-amber-600"><Edit className="w-4 h-4" /></button>
                      <button className="p-1.5 rounded-lg hover:bg-red-50 text-gray-500 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>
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

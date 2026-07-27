import React, { useState } from "react";
import { Send, Eye } from "lucide-react";
import { FilterBar } from "../ui/FilterBar";
import { AdminStatusBadge } from "../ui/AdminStatusBadge";
import { AdminButton } from "../ui/AdminButton";
import { AdminModal } from "../ui/AdminModal";

const alerts = [
  { id: "AL001", employee: "Ahmed Raza", site: "City Bank HQ", shift: "SH001", scheduled: "10:30 AM", deadline: "10:40 AM", responded: "10:34 AM", status: "verified" as const, location: "verified", face: "verified", liveness: "verified" },
  { id: "AL002", employee: "Bilal Khan", site: "Gulberg Mall", shift: "SH002", scheduled: "11:15 AM", deadline: "11:25 AM", responded: "11:22 AM", status: "verified" as const, location: "verified", face: "verified", liveness: "verified" },
  { id: "AL003", employee: "Farrukh Ali", site: "DHA Warehouse", shift: "SH003", scheduled: "12:00 PM", deadline: "12:10 PM", responded: "—", status: "missed" as const, location: "—", face: "—", liveness: "—" },
  { id: "AL004", employee: "Hassan Mir", site: "Plaza Hotel", shift: "SH005", scheduled: "02:30 PM", deadline: "02:40 PM", responded: "02:38 PM", status: "failed" as const, location: "verified", face: "face-not-matched", liveness: "verified" },
  { id: "AL005", employee: "Sara Ahmed", site: "Expo Center", shift: "SH006", scheduled: "09:45 AM", deadline: "09:55 AM", responded: "09:58 AM", status: "verified" as const, location: "verified", face: "verified", liveness: "liveness-failed" },
  { id: "AL006", employee: "Kamran Ali", site: "Tech Park", shift: "SH007", scheduled: "03:00 PM", deadline: "03:10 PM", responded: "—", status: "pending" as const, location: "—", face: "—", liveness: "—" },
];

export function SessionAlertsScreen() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [showManualAlert, setShowManualAlert] = useState(false);
  const [manualForm, setManualForm] = useState({ employee: "", shift: "", responseTime: "10", message: "" });

  const filtered = alerts.filter(a =>
    (!search || a.employee.toLowerCase().includes(search.toLowerCase())) &&
    (!statusFilter || a.status === statusFilter)
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <p className="text-sm text-gray-500">{alerts.length} total alerts today</p>
        <AdminButton variant="secondary" icon={<Send className="w-4 h-4" />} onClick={() => setShowManualAlert(true)}>
          Send Manual Alert
        </AdminButton>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-100">
          <FilterBar
            search={{ value: search, onChange: setSearch, placeholder: "Search employee or site..." }}
            filters={[{ key: "status", placeholder: "All Status", value: statusFilter, onChange: setStatusFilter, options: [{ label: "Verified", value: "verified" }, { label: "Pending", value: "pending" }, { label: "Missed", value: "missed" }, { label: "Failed", value: "failed" }] }]}
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 text-xs text-gray-500 uppercase border-b border-gray-100">
                {["Alert ID", "Employee", "Site", "Scheduled", "Deadline", "Responded", "Status", "Location", "Face", "Liveness", ""].map((h, i) => (
                  <th key={i} className="px-3 py-3 text-left font-medium whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map(a => (
                <tr key={a.id} className="text-sm hover:bg-gray-50">
                  <td className="px-3 py-3 font-mono text-xs text-gray-500">{a.id}</td>
                  <td className="px-3 py-3 font-medium text-gray-900 whitespace-nowrap">{a.employee}</td>
                  <td className="px-3 py-3 text-gray-600 whitespace-nowrap">{a.site}</td>
                  <td className="px-3 py-3 text-gray-600">{a.scheduled}</td>
                  <td className="px-3 py-3 text-gray-600">{a.deadline}</td>
                  <td className="px-3 py-3 text-gray-600">{a.responded}</td>
                  <td className="px-3 py-3"><AdminStatusBadge variant={a.status} /></td>
                  <td className="px-3 py-3">{a.location === "verified" ? <AdminStatusBadge variant="verified" /> : <span className="text-gray-400 text-xs">—</span>}</td>
                  <td className="px-3 py-3">{a.face === "verified" ? <AdminStatusBadge variant="verified" /> : a.face === "face-not-matched" ? <AdminStatusBadge variant="face-not-matched" /> : <span className="text-gray-400 text-xs">—</span>}</td>
                  <td className="px-3 py-3">{a.liveness === "verified" ? <AdminStatusBadge variant="verified" /> : a.liveness === "liveness-failed" ? <AdminStatusBadge variant="liveness-failed" /> : <span className="text-gray-400 text-xs">—</span>}</td>
                  <td className="px-3 py-3"><button className="p-1.5 rounded-lg hover:bg-blue-50 text-gray-500 hover:text-blue-600"><Eye className="w-4 h-4" /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manual Alert Modal */}
      <AdminModal open={showManualAlert} onClose={() => setShowManualAlert(false)} title="Send Manual Alert">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Select Employee</label>
            <select value={manualForm.employee} onChange={e => setManualForm(f => ({ ...f, employee: e.target.value }))}
              className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
              <option value="">Choose employee...</option>
              {["Ahmed Raza (SH001 - Active)", "Bilal Khan (SH002 - Active)", "Sara Ahmed (SH006 - Active)"].map(e => <option key={e}>{e}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Response Time Limit (minutes)</label>
            <input type="number" min="1" max="60" value={manualForm.responseTime} onChange={e => setManualForm(f => ({ ...f, responseTime: e.target.value }))}
              className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Message / Note (Optional)</label>
            <textarea rows={3} value={manualForm.message} onChange={e => setManualForm(f => ({ ...f, message: e.target.value }))} placeholder="Alert message..."
              className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <AdminButton variant="outline" onClick={() => setShowManualAlert(false)}>Cancel</AdminButton>
            <AdminButton variant="secondary" icon={<Send className="w-4 h-4" />} onClick={() => setShowManualAlert(false)}>Send Alert</AdminButton>
          </div>
        </div>
      </AdminModal>
    </div>
  );
}

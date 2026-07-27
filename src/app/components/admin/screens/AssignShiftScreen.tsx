import React, { useState } from "react";
import { Save, X, Clock, User, MapPin, Bell } from "lucide-react";
import { AdminButton } from "../ui/AdminButton";

export function AssignShiftScreen({ onBack }: { onBack: () => void }) {
  const [form, setForm] = useState({
    employee: "", site: "", date: "", startTime: "", endTime: "",
    alertCount: "3", alertResponseTime: "10", notes: "",
  });
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const hours = (() => {
    if (!form.startTime || !form.endTime) return null;
    const [sh, sm] = form.startTime.split(":").map(Number);
    const [eh, em] = form.endTime.split(":").map(Number);
    const diff = (eh * 60 + em) - (sh * 60 + sm);
    return diff > 0 ? (diff / 60).toFixed(1) : null;
  })();

  return (
    <div className="max-w-4xl">
      <div className="grid grid-cols-3 gap-6">
        {/* Form */}
        <div className="col-span-2 bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-4">
          <h2 className="text-lg font-semibold text-gray-900">Shift Assignment</h2>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Select Employee</label>
            <select value={form.employee} onChange={e => set("employee", e.target.value)}
              className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
              <option value="">Choose employee...</option>
              {["Ahmed Raza (EMP001)", "Bilal Khan (EMP002)", "Farrukh Ali (EMP003)", "Zara Malik (EMP004)"].map(e => <option key={e}>{e}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Select Site</label>
            <select value={form.site} onChange={e => set("site", e.target.value)}
              className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
              <option value="">Choose site...</option>
              {["City Bank HQ", "Gulberg Mall", "DHA Warehouse", "Askari Tower", "Expo Center"].map(s => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Shift Date</label>
            <input type="date" value={form.date} onChange={e => set("date", e.target.value)}
              className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Start Time</label>
              <input type="time" value={form.startTime} onChange={e => set("startTime", e.target.value)}
                className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">End Time</label>
              <input type="time" value={form.endTime} onChange={e => set("endTime", e.target.value)}
                className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Number of Session Alerts</label>
              <input type="number" min="0" max="20" value={form.alertCount} onChange={e => set("alertCount", e.target.value)}
                className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Alert Response Time (minutes)</label>
              <input type="number" min="1" max="60" value={form.alertResponseTime} onChange={e => set("alertResponseTime", e.target.value)}
                className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Notes (Optional)</label>
            <textarea rows={3} value={form.notes} onChange={e => set("notes", e.target.value)} placeholder="Any special instructions..."
              className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
            <AdminButton variant="outline" icon={<X className="w-4 h-4" />} onClick={onBack}>Cancel</AdminButton>
            <AdminButton variant="primary" icon={<Save className="w-4 h-4" />}>Assign Shift</AdminButton>
          </div>
        </div>

        {/* Summary Card */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 h-fit">
          <h3 className="font-semibold text-gray-900 mb-4">Assignment Summary</h3>
          <div className="space-y-3">
            {[
              { icon: <User className="w-4 h-4 text-blue-600" />, label: "Employee", value: form.employee || "Not selected" },
              { icon: <MapPin className="w-4 h-4 text-green-600" />, label: "Site", value: form.site || "Not selected" },
              { icon: <Clock className="w-4 h-4 text-amber-600" />, label: "Total Hours", value: hours ? `${hours} hours` : "—" },
              { icon: <Bell className="w-4 h-4 text-red-600" />, label: "Session Alerts", value: `${form.alertCount} alerts` },
            ].map(item => (
              <div key={item.label} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                {item.icon}
                <div>
                  <p className="text-xs text-gray-500">{item.label}</p>
                  <p className="text-sm font-medium text-gray-900">{item.value}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

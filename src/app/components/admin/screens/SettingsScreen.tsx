import React, { useState } from "react";
import { User, Building, Bell, ClipboardList, MapPin, Lock, Shield, Save } from "lucide-react";
import { AdminButton } from "../ui/AdminButton";

const sections = [
  { id: "profile", label: "Admin Profile", icon: <User className="w-4 h-4" /> },
  { id: "company", label: "Company Information", icon: <Building className="w-4 h-4" /> },
  { id: "alerts", label: "Alert Configuration", icon: <Bell className="w-4 h-4" /> },
  { id: "attendance", label: "Attendance Rules", icon: <ClipboardList className="w-4 h-4" /> },
  { id: "geofence", label: "Geofence Accuracy", icon: <MapPin className="w-4 h-4" /> },
  { id: "password", label: "Change Password", icon: <Lock className="w-4 h-4" /> },
  { id: "roles", label: "Role & Access Settings", icon: <Shield className="w-4 h-4" /> },
];

function Field({ label, value, type = "text", placeholder = "" }: { label: string; value: string; type?: string; placeholder?: string }) {
  const [v, setV] = useState(value);
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <input type={type} value={v} onChange={e => setV(e.target.value)} placeholder={placeholder}
        className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
    </div>
  );
}

function Toggle({ label, desc, defaultOn = false }: { label: string; desc?: string; defaultOn?: boolean }) {
  const [on, setOn] = useState(defaultOn);
  return (
    <div className="flex items-center justify-between py-3">
      <div>
        <p className="text-sm font-medium text-gray-900">{label}</p>
        {desc && <p className="text-xs text-gray-500 mt-0.5">{desc}</p>}
      </div>
      <button onClick={() => setOn(!on)} className={`w-10 h-5 rounded-full transition-colors relative ${on ? "bg-[#1E3A8A]" : "bg-gray-300"}`}>
        <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${on ? "translate-x-5" : "translate-x-0.5"}`} />
      </button>
    </div>
  );
}

export function SettingsScreen() {
  const [active, setActive] = useState("profile");

  return (
    <div className="flex gap-6 max-w-5xl">
      {/* Sidebar */}
      <div className="w-56 flex-shrink-0">
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          {sections.map(s => (
            <button key={s.id} onClick={() => setActive(s.id)}
              className={`w-full flex items-center gap-3 px-4 py-3 text-sm font-medium transition-colors border-b border-gray-100 last:border-0 ${active === s.id ? "bg-[#1E3A8A]/5 text-[#1E3A8A]" : "text-gray-600 hover:bg-gray-50"}`}>
              {s.icon}{s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 bg-white rounded-xl border border-gray-200 shadow-sm p-6">
        {active === "profile" && (
          <div className="space-y-4">
            <h3 className="font-semibold text-gray-900 text-lg">Admin Profile</h3>
            <div className="flex items-center gap-4 mb-4">
              <div className="w-16 h-16 rounded-full bg-[#1E3A8A] flex items-center justify-center text-white text-2xl font-bold">A</div>
              <AdminButton variant="outline" size="sm">Change Photo</AdminButton>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Full Name" value="Admin User" />
              <Field label="Email" value="admin@geoface.com" type="email" />
              <Field label="Phone" value="0300-0000000" />
              <Field label="Role" value="HR Manager" />
            </div>
            <div className="flex justify-end"><AdminButton variant="primary" icon={<Save className="w-4 h-4" />}>Save Changes</AdminButton></div>
          </div>
        )}
        {active === "company" && (
          <div className="space-y-4">
            <h3 className="font-semibold text-gray-900 text-lg">Company Information</h3>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Company Name" value="SecureGuard Pakistan Ltd." />
              <Field label="Company Email" value="info@secureguard.pk" type="email" />
              <Field label="Company Phone" value="042-35000000" />
              <Field label="Registration No." value="SECP-12345-PKG" />
            </div>
            <Field label="Company Address" value="12-A, Main Boulevard Gulberg, Lahore" />
            <div className="flex justify-end"><AdminButton variant="primary" icon={<Save className="w-4 h-4" />}>Save Changes</AdminButton></div>
          </div>
        )}
        {active === "alerts" && (
          <div className="space-y-2">
            <h3 className="font-semibold text-gray-900 text-lg mb-4">Alert Configuration</h3>
            <Toggle label="Enable Session Alerts" desc="Randomly send verification alerts during shifts" defaultOn />
            <Toggle label="Email Notifications for Missed Alerts" defaultOn />
            <Toggle label="SMS Notifications" desc="Send SMS when alert is missed or failed" />
            <Toggle label="Auto-mark Absent on No Check-In" defaultOn />
            <div className="pt-2 grid grid-cols-2 gap-4">
              <Field label="Default Alert Response Time (minutes)" value="10" />
              <Field label="Minimum Alerts per 8h Shift" value="3" />
            </div>
            <div className="flex justify-end pt-2"><AdminButton variant="primary" icon={<Save className="w-4 h-4" />}>Save Changes</AdminButton></div>
          </div>
        )}
        {active === "attendance" && (
          <div className="space-y-2">
            <h3 className="font-semibold text-gray-900 text-lg mb-4">Attendance Rules</h3>
            <Toggle label="Allow Late Check-In" desc="Mark as Late if check-in is after shift start" defaultOn />
            <Toggle label="Require Face Verification for Check-In" defaultOn />
            <Toggle label="Require Liveness Detection" defaultOn />
            <Toggle label="Require Location Verification" defaultOn />
            <Toggle label="Allow Check-Out only via Face Verification" />
            <div className="pt-2 grid grid-cols-2 gap-4">
              <Field label="Late Threshold (minutes)" value="15" />
              <Field label="Minimum Hours for Full Day" value="7" />
            </div>
            <div className="flex justify-end pt-2"><AdminButton variant="primary" icon={<Save className="w-4 h-4" />}>Save Changes</AdminButton></div>
          </div>
        )}
        {active === "geofence" && (
          <div className="space-y-4">
            <h3 className="font-semibold text-gray-900 text-lg">Geofence Accuracy Settings</h3>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Default Geofence Radius (meters)" value="100" />
              <Field label="GPS Accuracy Threshold (meters)" value="20" />
            </div>
            <Toggle label="Allow Buffer Zone" desc="Add 10% buffer to geofence radius for GPS error" defaultOn />
            <Toggle label="Alert on Geofence Exit During Shift" defaultOn />
            <div className="flex justify-end pt-2"><AdminButton variant="primary" icon={<Save className="w-4 h-4" />}>Save Changes</AdminButton></div>
          </div>
        )}
        {active === "password" && (
          <div className="space-y-4">
            <h3 className="font-semibold text-gray-900 text-lg">Change Password</h3>
            <Field label="Current Password" value="" type="password" placeholder="Enter current password" />
            <Field label="New Password" value="" type="password" placeholder="Enter new password" />
            <Field label="Confirm New Password" value="" type="password" placeholder="Confirm new password" />
            <div className="flex justify-end"><AdminButton variant="primary" icon={<Lock className="w-4 h-4" />}>Update Password</AdminButton></div>
          </div>
        )}
        {active === "roles" && (
          <div className="space-y-4">
            <h3 className="font-semibold text-gray-900 text-lg">Role & Access Settings</h3>
            {[
              { role: "Super Admin", perms: ["All access", "User management", "System settings"] },
              { role: "HR Manager", perms: ["Employees", "Leave Requests", "Reports"] },
              { role: "Operations Manager", perms: ["Shifts", "Attendance", "Session Alerts", "Sites"] },
              { role: "Site Supervisor", perms: ["Attendance (own site)", "Incidents", "Alerts"] },
            ].map(r => (
              <div key={r.role} className="p-4 border border-gray-200 rounded-xl">
                <p className="font-medium text-gray-900">{r.role}</p>
                <div className="flex flex-wrap gap-2 mt-2">
                  {r.perms.map(p => <span key={p} className="px-2 py-0.5 bg-blue-50 text-blue-700 text-xs rounded-md border border-blue-200">{p}</span>)}
                </div>
              </div>
            ))}
            <div className="flex justify-end"><AdminButton variant="primary" icon={<Save className="w-4 h-4" />}>Save Roles</AdminButton></div>
          </div>
        )}
      </div>
    </div>
  );
}

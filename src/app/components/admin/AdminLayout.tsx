import React from "react";
import { AdminSidebar, AdminScreen } from "./AdminSidebar";
import { AdminHeader } from "./AdminHeader";

const screenTitles: Record<AdminScreen, string> = {
  "admin-login": "Login",
  dashboard: "Dashboard",
  employees: "Employee Management",
  "add-employee": "Add / Edit Employee",
  "face-enrollment": "Face Enrollment",
  sites: "Sites & Geofences",
  "add-site": "Add / Edit Site",
  shifts: "Shift Management",
  "assign-shift": "Assign Shift",
  attendance: "Attendance Monitoring",
  "attendance-detail": "Attendance Detail",
  "session-alerts": "Session Alerts",
  "leave-requests": "Leave Requests",
  "leave-detail": "Leave Request Detail",
  "incident-reports": "Incident Reports",
  "incident-detail": "Incident Detail",
  reports: "Reports",
  notifications: "Notifications",
  settings: "Settings",
};

interface AdminLayoutProps {
  current: AdminScreen;
  onNavigate: (screen: AdminScreen) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

export function AdminLayout({ current, onNavigate, onLogout, children }: AdminLayoutProps) {
  return (
    <div className="min-h-screen bg-[#F7F8FA] font-[Inter,sans-serif]">
      <AdminSidebar current={current} onNavigate={onNavigate} onLogout={onLogout} />
      <AdminHeader title={screenTitles[current]} />
      <main className="ml-64 pt-16 min-h-screen">
        <div className="p-6">{children}</div>
      </main>
    </div>
  );
}

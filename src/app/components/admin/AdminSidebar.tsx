import React from "react";
import {
  LayoutDashboard, Users, MapPin, Clock, ClipboardList,
  Bell, Calendar, FileWarning, BarChart3, BellRing,
  Settings, LogOut, Shield
} from "lucide-react";

export type AdminScreen =
  | "admin-login" | "dashboard" | "employees" | "add-employee" | "face-enrollment"
  | "sites" | "add-site" | "shifts" | "assign-shift" | "attendance"
  | "attendance-detail" | "session-alerts" | "leave-requests" | "leave-detail"
  | "incident-reports" | "incident-detail" | "reports" | "notifications" | "settings";

interface NavItem {
  id: AdminScreen;
  label: string;
  icon: React.ReactNode;
}

const navItems: NavItem[] = [
  { id: "dashboard", label: "Dashboard", icon: <LayoutDashboard className="w-5 h-5" /> },
  { id: "employees", label: "Employees", icon: <Users className="w-5 h-5" /> },
  { id: "sites", label: "Sites & Geofences", icon: <MapPin className="w-5 h-5" /> },
  { id: "shifts", label: "Shifts", icon: <Clock className="w-5 h-5" /> },
  { id: "attendance", label: "Attendance", icon: <ClipboardList className="w-5 h-5" /> },
  { id: "session-alerts", label: "Session Alerts", icon: <Bell className="w-5 h-5" /> },
  { id: "leave-requests", label: "Leave Requests", icon: <Calendar className="w-5 h-5" /> },
  { id: "incident-reports", label: "Incident Reports", icon: <FileWarning className="w-5 h-5" /> },
  { id: "reports", label: "Reports", icon: <BarChart3 className="w-5 h-5" /> },
  { id: "notifications", label: "Notifications", icon: <BellRing className="w-5 h-5" /> },
  { id: "settings", label: "Settings", icon: <Settings className="w-5 h-5" /> },
];

interface AdminSidebarProps {
  current: AdminScreen;
  onNavigate: (screen: AdminScreen) => void;
  onLogout: () => void;
}

export function AdminSidebar({ current, onNavigate, onLogout }: AdminSidebarProps) {
  return (
    <aside className="fixed left-0 top-0 h-screen w-64 bg-[#1E3A8A] flex flex-col z-40">
      {/* Logo */}
      <div className="px-6 py-5 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-white/20 rounded-lg flex items-center justify-center">
            <Shield className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="text-white font-bold text-base leading-tight">GeoFace</p>
            <p className="text-blue-200 text-xs">Nexus Admin</p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 overflow-y-auto space-y-1">
        {navItems.map(item => {
          const isActive = current === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? "bg-white/20 text-white"
                  : "text-blue-200 hover:bg-white/10 hover:text-white"
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Logout */}
      <div className="px-3 py-4 border-t border-white/10">
        <button
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-blue-200 hover:bg-white/10 hover:text-white transition-colors"
        >
          <LogOut className="w-5 h-5" />
          Logout
        </button>
      </div>
    </aside>
  );
}

import React, { useState } from "react";
import { Bell, CheckCircle, AlertTriangle, XCircle, Calendar, FileWarning, Clock, MapPin } from "lucide-react";

const notifications = [
  { id: 1, type: "check-in", icon: <CheckCircle className="w-5 h-5 text-green-600" />, bg: "bg-green-50", title: "Employee Checked In", desc: "Ahmed Raza checked in at City Bank HQ", time: "8 min ago", read: false },
  { id: 2, type: "missed-alert", icon: <AlertTriangle className="w-5 h-5 text-amber-600" />, bg: "bg-amber-50", title: "Session Alert Missed", desc: "Farrukh Ali missed scheduled session alert at DHA Warehouse", time: "22 min ago", read: false },
  { id: 3, type: "face-fail", icon: <XCircle className="w-5 h-5 text-red-600" />, bg: "bg-red-50", title: "Face Verification Failed", desc: "Hassan Mir — face not matched at Plaza Hotel", time: "45 min ago", read: false },
  { id: 4, type: "leave", icon: <Calendar className="w-5 h-5 text-blue-600" />, bg: "bg-blue-50", title: "Leave Request Submitted", desc: "Ahmed Raza submitted a sick leave request for June 15", time: "1h ago", read: false },
  { id: 5, type: "incident", icon: <FileWarning className="w-5 h-5 text-red-600" />, bg: "bg-red-50", title: "Incident Report Submitted", desc: "Critical incident reported at Gulberg Mall by Tariq Mehmood", time: "2h ago", read: true },
  { id: 6, type: "shift-complete", icon: <Clock className="w-5 h-5 text-green-600" />, bg: "bg-green-50", title: "Shift Completed", desc: "Kamran Ali completed shift at Tech Park successfully", time: "3h ago", read: true },
  { id: 7, type: "geofence", icon: <MapPin className="w-5 h-5 text-orange-600" />, bg: "bg-orange-50", title: "Employee Outside Geofence", desc: "Sara Ahmed was detected outside geofence at Expo Center", time: "4h ago", read: true },
  { id: 8, type: "check-in", icon: <CheckCircle className="w-5 h-5 text-green-600" />, bg: "bg-green-50", title: "Employee Checked In", desc: "Bilal Khan checked in at Gulberg Mall", time: "5h ago", read: true },
];

export function NotificationsAdminScreen() {
  const [data, setData] = useState(notifications);

  const unread = data.filter(n => !n.read).length;

  const markAllRead = () => setData(d => d.map(n => ({ ...n, read: true })));
  const markRead = (id: number) => setData(d => d.map(n => n.id === id ? { ...n, read: true } : n));

  return (
    <div className="max-w-3xl">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2">
          <Bell className="w-5 h-5 text-gray-600" />
          <span className="text-sm text-gray-600">{unread} unread notifications</span>
        </div>
        {unread > 0 && (
          <button onClick={markAllRead} className="text-sm text-[#1E3A8A] font-medium hover:underline">Mark all as read</button>
        )}
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden divide-y divide-gray-100">
        {data.map(n => (
          <div
            key={n.id}
            onClick={() => markRead(n.id)}
            className={`flex items-start gap-4 px-5 py-4 cursor-pointer hover:bg-gray-50 transition-colors ${!n.read ? "bg-blue-50/30" : ""}`}
          >
            <div className={`w-10 h-10 rounded-full ${n.bg} flex items-center justify-center flex-shrink-0`}>
              {n.icon}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <p className={`text-sm font-medium ${n.read ? "text-gray-700" : "text-gray-900"}`}>{n.title}</p>
                {!n.read && <span className="w-2 h-2 rounded-full bg-blue-600 flex-shrink-0" />}
              </div>
              <p className="text-sm text-gray-500 mt-0.5">{n.desc}</p>
            </div>
            <span className="text-xs text-gray-400 flex-shrink-0 mt-0.5">{n.time}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

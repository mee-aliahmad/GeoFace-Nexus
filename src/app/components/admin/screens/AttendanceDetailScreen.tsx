import React from "react";
import { ArrowLeft, CheckCircle, XCircle, Clock, MapPin, User, Building } from "lucide-react";
import { AdminStatusBadge } from "../ui/AdminStatusBadge";
import { AdminButton } from "../ui/AdminButton";

const timeline = [
  { time: "08:02 AM", event: "Check-In Attempt", detail: "Location verified · Face matched · Liveness passed", ok: true },
  { time: "08:02 AM", event: "Attendance Marked", detail: "Employee marked as Present", ok: true },
  { time: "10:30 AM", event: "Session Alert #1", detail: "Alert sent — Responded in 4 min 12 sec", ok: true },
  { time: "01:15 PM", event: "Session Alert #2", detail: "Alert sent — Responded in 7 min 45 sec", ok: true },
  { time: "03:45 PM", event: "Session Alert #3", detail: "Alert sent — No response (Missed)", ok: false },
  { time: "04:05 PM", event: "Check-Out", detail: "Location verified · Face matched · Liveness passed", ok: true },
  { time: "04:05 PM", event: "Shift Completed", detail: "Total hours: 8.0h · 1 alert missed", ok: true },
];

export function AttendanceDetailScreen({ onBack }: { onBack: () => void }) {
  return (
    <div className="max-w-4xl space-y-6">
      <AdminButton variant="ghost" icon={<ArrowLeft className="w-4 h-4" />} onClick={onBack}>Back to Attendance</AdminButton>

      <div className="grid grid-cols-3 gap-5">
        {/* Employee Info */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2"><User className="w-4 h-4" /> Employee</h3>
          <div className="flex flex-col items-center gap-2 mb-4">
            <div className="w-16 h-16 rounded-full bg-[#1E3A8A]/10 flex items-center justify-center text-[#1E3A8A] text-xl font-bold">A</div>
            <p className="font-semibold text-gray-900">Ahmed Raza</p>
            <p className="text-sm text-gray-500">EMP001 · Security Guard</p>
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-gray-500">Phone</span><span>0300-1234567</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Status</span><AdminStatusBadge variant="present" /></div>
          </div>
        </div>

        {/* Site Info */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2"><Building className="w-4 h-4" /> Site</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-gray-500">Site</span><span className="font-medium">City Bank HQ</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Address</span><span className="text-right">Mall Road, Lahore</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Radius</span><span>100m</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Location</span><AdminStatusBadge variant="verified" /></div>
          </div>
        </div>

        {/* Shift Info */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2"><Clock className="w-4 h-4" /> Shift</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-gray-500">Date</span><span>June 12, 2025</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Check-In</span><span className="font-medium text-green-600">08:02 AM</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Check-Out</span><span className="font-medium text-green-600">04:05 PM</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Total Hours</span><span className="font-bold">8.0h</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Missed Alerts</span><span className="text-red-600 font-medium">1</span></div>
          </div>
        </div>
      </div>

      {/* Verification Results */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="font-semibold text-gray-900 mb-4">Verification Results</h3>
        <div className="grid grid-cols-3 gap-4">
          {[
            { label: "Location Verification", status: "verified" as const, detail: "Within 45m of geofence center" },
            { label: "Face Recognition", status: "verified" as const, detail: "98.7% confidence match" },
            { label: "Liveness Detection", status: "verified" as const, detail: "Real face confirmed" },
          ].map(v => (
            <div key={v.label} className="p-4 rounded-lg bg-green-50 border border-green-200 flex flex-col gap-2">
              <CheckCircle className="w-5 h-5 text-green-600" />
              <p className="text-sm font-medium text-gray-900">{v.label}</p>
              <p className="text-xs text-gray-500">{v.detail}</p>
              <AdminStatusBadge variant={v.status} />
            </div>
          ))}
        </div>
      </div>

      {/* Timeline */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="font-semibold text-gray-900 mb-4">Attendance Timeline</h3>
        <div className="relative">
          <div className="absolute left-4 top-0 bottom-0 w-px bg-gray-200" />
          <div className="space-y-4">
            {timeline.map((t, i) => (
              <div key={i} className="flex gap-4 relative">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 z-10 ${t.ok ? "bg-green-100" : "bg-red-100"}`}>
                  {t.ok ? <CheckCircle className="w-4 h-4 text-green-600" /> : <XCircle className="w-4 h-4 text-red-600" />}
                </div>
                <div className="flex-1 pb-4">
                  <div className="flex items-center gap-3">
                    <p className="text-sm font-medium text-gray-900">{t.event}</p>
                    <span className="text-xs text-gray-400">{t.time}</span>
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5">{t.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

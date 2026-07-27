import React, { useState } from "react";
import { Camera, Upload, CheckCircle, Circle, AlertCircle, Save } from "lucide-react";
import { AdminButton } from "../ui/AdminButton";
import { AdminStatusBadge } from "../ui/AdminStatusBadge";

const angles = [
  { label: "Front Face", desc: "Look directly at the camera", done: true },
  { label: "Left Side", desc: "Turn head slightly to the left", done: true },
  { label: "Right Side", desc: "Turn head slightly to the right", done: false },
];

export function FaceEnrollmentScreen({ onBack }: { onBack: () => void }) {
  const [captured, setCaptured] = useState([true, true, false]);

  return (
    <div className="max-w-4xl">
      <div className="grid grid-cols-3 gap-6">
        {/* Employee Card */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <h3 className="font-semibold text-gray-900 mb-4">Employee Details</h3>
          <div className="flex flex-col items-center gap-3 mb-4">
            <div className="w-20 h-20 rounded-full bg-[#1E3A8A]/10 flex items-center justify-center text-[#1E3A8A] text-2xl font-bold">A</div>
            <div className="text-center">
              <p className="font-semibold text-gray-900">Ahmed Raza</p>
              <p className="text-sm text-gray-500">EMP001</p>
              <p className="text-sm text-gray-500">Security Guard</p>
            </div>
            <AdminStatusBadge variant="not-enrolled" />
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-gray-500">Site</span><span className="font-medium">City Bank HQ</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Phone</span><span className="font-medium">0300-1234567</span></div>
          </div>

          {/* Progress */}
          <div className="mt-5 pt-5 border-t border-gray-100">
            <p className="text-sm font-medium text-gray-700 mb-3">Enrollment Progress</p>
            <div className="flex gap-1 mb-2">
              {captured.map((done, i) => (
                <div key={i} className={`flex-1 h-1.5 rounded-full ${done ? "bg-green-500" : "bg-gray-200"}`} />
              ))}
            </div>
            <p className="text-xs text-gray-500">{captured.filter(Boolean).length} of {captured.length} angles captured</p>
          </div>
        </div>

        {/* Camera Area */}
        <div className="col-span-2 space-y-4">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="bg-gray-900 aspect-video flex items-center justify-center relative">
              <div className="text-center text-white">
                <Camera className="w-16 h-16 mx-auto mb-3 opacity-50" />
                <p className="text-gray-400">Camera feed will appear here</p>
                <p className="text-gray-500 text-sm mt-1">Position face within the frame</p>
              </div>
              {/* Face frame overlay */}
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-40 h-48 border-2 border-dashed border-blue-400 rounded-full opacity-60" />
              </div>
            </div>
            <div className="p-4 flex gap-3">
              <AdminButton variant="primary" icon={<Camera className="w-4 h-4" />} onClick={() => setCaptured(c => { const n = [...c]; const idx = n.findIndex(x => !x); if (idx >= 0) n[idx] = true; return n; })}>
                Capture Photo
              </AdminButton>
              <AdminButton variant="outline" icon={<Upload className="w-4 h-4" />}>Upload Image</AdminButton>
            </div>
          </div>

          {/* Angle Instructions */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
            <h3 className="font-semibold text-gray-900 mb-4">Capture Instructions</h3>
            <div className="space-y-3">
              {angles.map((a, i) => (
                <div key={i} className={`flex items-center gap-3 p-3 rounded-lg border ${captured[i] ? "border-green-200 bg-green-50" : "border-gray-200 bg-gray-50"}`}>
                  {captured[i]
                    ? <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0" />
                    : <Circle className="w-5 h-5 text-gray-400 flex-shrink-0" />
                  }
                  <div>
                    <p className="text-sm font-medium text-gray-900">{a.label}</p>
                    <p className="text-xs text-gray-500">{a.desc}</p>
                  </div>
                  {captured[i] && <span className="ml-auto text-xs text-green-600 font-medium">Done</span>}
                </div>
              ))}
            </div>

            {/* Quality Status */}
            <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
              <p className="text-sm text-amber-700">Capture all 3 angles for complete face enrollment.</p>
            </div>

            <div className="flex justify-end gap-3 mt-4">
              <AdminButton variant="outline" onClick={onBack}>Cancel</AdminButton>
              <AdminButton variant="secondary" icon={<Save className="w-4 h-4" />} disabled={!captured.every(Boolean)}>
                Save Face Data
              </AdminButton>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

import React, { useState } from "react";
import { ArrowLeft, Image, Clock, Eye } from "lucide-react";
import { AdminStatusBadge } from "../ui/AdminStatusBadge";
import { AdminButton } from "../ui/AdminButton";

export function IncidentDetailAdminScreen({ onBack }: { onBack: () => void }) {
  const [remarks, setRemarks] = useState("");
  const [status, setStatus] = useState<"submitted" | "under-review" | "resolved">("submitted");

  return (
    <div className="max-w-3xl space-y-5">
      <AdminButton variant="ghost" icon={<ArrowLeft className="w-4 h-4" />} onClick={onBack}>Back to Incidents</AdminButton>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Suspicious Activity Near Entrance</h2>
            <div className="flex items-center gap-2 mt-2">
              <AdminStatusBadge variant="critical" />
              <AdminStatusBadge variant={status} />
            </div>
          </div>
          <p className="text-sm text-gray-500 flex items-center gap-1"><Clock className="w-4 h-4" /> June 12, 2025 · 08:45 AM</p>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-5">
          <div className="p-3 bg-gray-50 rounded-lg text-sm">
            <p className="text-gray-500">Employee</p>
            <p className="font-medium text-gray-900 mt-0.5">Ahmed Raza (EMP001)</p>
          </div>
          <div className="p-3 bg-gray-50 rounded-lg text-sm">
            <p className="text-gray-500">Site</p>
            <p className="font-medium text-gray-900 mt-0.5">City Bank HQ</p>
          </div>
        </div>

        <div className="mb-5">
          <p className="text-sm font-medium text-gray-700 mb-2">Incident Description</p>
          <p className="text-sm text-gray-600 leading-relaxed bg-gray-50 p-4 rounded-lg">
            An unidentified individual was observed loitering near the main entrance of the City Bank HQ for approximately 20 minutes between 08:20 and 08:40 AM. The individual appeared to be monitoring the entrance and the security post. Guard immediately alerted the area supervisor and noted the individual's appearance. The person left the area before police could be contacted.
          </p>
        </div>

        {/* Evidence */}
        <div className="mb-5">
          <p className="text-sm font-medium text-gray-700 mb-2">Uploaded Evidence</p>
          <div className="grid grid-cols-3 gap-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="aspect-video bg-gray-100 rounded-lg flex items-center justify-center border border-gray-200 cursor-pointer hover:border-blue-300 transition-colors">
                <div className="text-center">
                  <Image className="w-6 h-6 text-gray-400 mx-auto mb-1" />
                  <p className="text-xs text-gray-400">Photo {i}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Admin Action */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="font-semibold text-gray-900 mb-4">Admin Response</h3>
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-1">Admin Remarks</label>
          <textarea rows={3} value={remarks} onChange={e => setRemarks(e.target.value)} placeholder="Add your remarks or investigation notes..."
            className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
        </div>
        <div className="flex gap-3">
          <AdminButton variant="outline" icon={<Eye className="w-4 h-4" />} onClick={() => setStatus("under-review")} disabled={status === "under-review" || status === "resolved"}>
            Mark Under Review
          </AdminButton>
          <AdminButton variant="secondary" onClick={() => setStatus("resolved")} disabled={status === "resolved"}>
            Mark Resolved
          </AdminButton>
        </div>
        {status !== "submitted" && (
          <p className={`mt-3 text-sm font-medium ${status === "resolved" ? "text-green-600" : "text-amber-600"}`}>
            Status updated to: {status === "under-review" ? "Under Review" : "Resolved"}
          </p>
        )}
      </div>
    </div>
  );
}

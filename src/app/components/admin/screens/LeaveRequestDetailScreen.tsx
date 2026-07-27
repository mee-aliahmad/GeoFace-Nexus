import React, { useState } from "react";
import { ArrowLeft, CheckCircle, XCircle } from "lucide-react";
import { AdminStatusBadge } from "../ui/AdminStatusBadge";
import { AdminButton } from "../ui/AdminButton";

export function LeaveRequestDetailScreen({ onBack }: { onBack: () => void }) {
  const [remarks, setRemarks] = useState("");
  const [status, setStatus] = useState<"pending" | "approved" | "rejected">("pending");

  return (
    <div className="max-w-2xl space-y-5">
      <AdminButton variant="ghost" icon={<ArrowLeft className="w-4 h-4" />} onClick={onBack}>Back to Leave Requests</AdminButton>

      {/* Employee Details */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h2 className="font-semibold text-gray-900 mb-4">Employee Details</h2>
        <div className="flex items-center gap-4 mb-4">
          <div className="w-14 h-14 rounded-full bg-[#1E3A8A]/10 flex items-center justify-center text-[#1E3A8A] text-xl font-bold">A</div>
          <div>
            <p className="font-semibold text-gray-900">Ahmed Raza</p>
            <p className="text-sm text-gray-500">EMP001 · Security Guard</p>
            <p className="text-sm text-gray-500">City Bank HQ</p>
          </div>
        </div>
      </div>

      {/* Leave Details */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h2 className="font-semibold text-gray-900 mb-4">Leave Details</h2>
        <div className="grid grid-cols-2 gap-4 text-sm">
          {[
            ["Leave Type", "Sick Leave"], ["Leave Date", "June 15, 2025"],
            ["Shift", "SH001 · 08:00–16:00"], ["Current Status", ""],
          ].map(([k, v]) => (
            <div key={k}>
              <p className="text-gray-500">{k}</p>
              {k === "Current Status" ? <AdminStatusBadge variant={status} className="mt-1" /> : <p className="font-medium text-gray-900 mt-0.5">{v}</p>}
            </div>
          ))}
        </div>
        <div className="mt-4 p-4 bg-gray-50 rounded-lg">
          <p className="text-sm text-gray-500 mb-1">Reason</p>
          <p className="text-sm text-gray-900">Fever and body pain — doctor advised rest for 2 days.</p>
        </div>
      </div>

      {/* Admin Action */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h2 className="font-semibold text-gray-900 mb-4">Admin Action</h2>
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-1">Admin Remarks</label>
          <textarea rows={3} value={remarks} onChange={e => setRemarks(e.target.value)} placeholder="Add remarks (optional)..."
            className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
        </div>
        <div className="flex gap-3">
          <AdminButton variant="secondary" icon={<CheckCircle className="w-4 h-4" />} onClick={() => setStatus("approved")} disabled={status !== "pending"}>
            Approve Leave
          </AdminButton>
          <AdminButton variant="danger" icon={<XCircle className="w-4 h-4" />} onClick={() => setStatus("rejected")} disabled={status !== "pending"}>
            Reject Leave
          </AdminButton>
        </div>
        {status !== "pending" && (
          <p className={`mt-3 text-sm font-medium ${status === "approved" ? "text-green-600" : "text-red-600"}`}>
            Leave has been {status}.
          </p>
        )}
      </div>
    </div>
  );
}

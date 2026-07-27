import React from "react";

type BadgeVariant =
  | "verified" | "failed" | "pending" | "missed" | "approved" | "rejected"
  | "active" | "inactive" | "present" | "absent" | "late" | "completed"
  | "upcoming" | "low" | "medium" | "high" | "critical" | "submitted"
  | "under-review" | "resolved" | "outside-geofence" | "face-not-matched"
  | "liveness-failed" | "enrolled" | "not-enrolled";

const variantStyles: Record<BadgeVariant, string> = {
  verified: "bg-green-100 text-green-700 border-green-200",
  approved: "bg-green-100 text-green-700 border-green-200",
  present: "bg-green-100 text-green-700 border-green-200",
  completed: "bg-green-100 text-green-700 border-green-200",
  active: "bg-blue-100 text-blue-700 border-blue-200",
  enrolled: "bg-blue-100 text-blue-700 border-blue-200",
  upcoming: "bg-blue-100 text-blue-700 border-blue-200",
  pending: "bg-amber-100 text-amber-700 border-amber-200",
  late: "bg-amber-100 text-amber-700 border-amber-200",
  submitted: "bg-amber-100 text-amber-700 border-amber-200",
  "under-review": "bg-amber-100 text-amber-700 border-amber-200",
  low: "bg-sky-100 text-sky-700 border-sky-200",
  medium: "bg-amber-100 text-amber-700 border-amber-200",
  failed: "bg-red-100 text-red-700 border-red-200",
  missed: "bg-red-100 text-red-700 border-red-200",
  rejected: "bg-red-100 text-red-700 border-red-200",
  absent: "bg-red-100 text-red-700 border-red-200",
  high: "bg-red-100 text-red-700 border-red-200",
  critical: "bg-red-900 text-white border-red-900",
  inactive: "bg-gray-100 text-gray-600 border-gray-200",
  resolved: "bg-gray-100 text-gray-600 border-gray-200",
  "outside-geofence": "bg-orange-100 text-orange-700 border-orange-200",
  "face-not-matched": "bg-red-100 text-red-700 border-red-200",
  "liveness-failed": "bg-red-100 text-red-700 border-red-200",
  "not-enrolled": "bg-gray-100 text-gray-600 border-gray-200",
};

const variantLabels: Record<BadgeVariant, string> = {
  verified: "Verified",
  failed: "Failed",
  pending: "Pending",
  missed: "Missed",
  approved: "Approved",
  rejected: "Rejected",
  active: "Active",
  inactive: "Inactive",
  present: "Present",
  absent: "Absent",
  late: "Late",
  completed: "Completed",
  upcoming: "Upcoming",
  low: "Low",
  medium: "Medium",
  high: "High",
  critical: "Critical",
  submitted: "Submitted",
  "under-review": "Under Review",
  resolved: "Resolved",
  "outside-geofence": "Outside Geofence",
  "face-not-matched": "Face Not Matched",
  "liveness-failed": "Liveness Failed",
  enrolled: "Enrolled",
  "not-enrolled": "Not Enrolled",
};

interface AdminStatusBadgeProps {
  variant: BadgeVariant;
  label?: string;
  className?: string;
}

export function AdminStatusBadge({ variant, label, className = "" }: AdminStatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${variantStyles[variant]} ${className}`}
    >
      {label ?? variantLabels[variant]}
    </span>
  );
}

// Application-wide enums as const objects for type safety

export const ShiftStatus = {
  ACTIVE: 'active',
  UPCOMING: 'upcoming',
  COMPLETED: 'completed',
  MISSED: 'missed',
  /** Called off by an admin. The row is kept rather than deleted so its
   *  alerts, attendance and audit entries survive as evidence. */
  CANCELLED: 'cancelled',
} as const;
export type ShiftStatusType = (typeof ShiftStatus)[keyof typeof ShiftStatus];

export const AlertStatus = {
  PENDING: 'pending',
  VERIFIED: 'verified',
  MISSED: 'missed',
  FAILED: 'failed',
} as const;
export type AlertStatusType = (typeof AlertStatus)[keyof typeof AlertStatus];

export const LeaveStatus = {
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
} as const;
export type LeaveStatusType = (typeof LeaveStatus)[keyof typeof LeaveStatus];

export const LeaveType = {
  SICK: 'sick',
  PERSONAL: 'personal',
  EMERGENCY: 'emergency',
  OTHER: 'other',
} as const;
export type LeaveTypeValue = (typeof LeaveType)[keyof typeof LeaveType];

export const IncidentStatus = {
  SUBMITTED: 'submitted',
  UNDER_REVIEW: 'under-review',
  RESOLVED: 'resolved',
} as const;
export type IncidentStatusType = (typeof IncidentStatus)[keyof typeof IncidentStatus];

export const IncidentSeverity = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  CRITICAL: 'critical',
} as const;
export type IncidentSeverityType = (typeof IncidentSeverity)[keyof typeof IncidentSeverity];

export const AttendanceStatus = {
  PRESENT: 'present',
  ABSENT: 'absent',
  LATE: 'late',
  ON_LEAVE: 'on-leave',
  /** Checked in and out — the shift is finished. */
  COMPLETED: 'completed',
  /** Marked, but a verification check did not pass. */
  FAILED: 'failed',
} as const;
export type AttendanceStatusType = (typeof AttendanceStatus)[keyof typeof AttendanceStatus];

export const VerificationStatus = {
  PENDING: 'pending',
  PROCESSING: 'processing',
  VERIFIED: 'verified',
  FAILED: 'failed',
} as const;
export type VerificationStatusType = (typeof VerificationStatus)[keyof typeof VerificationStatus];

export const NotificationCategory = {
  ATTENDANCE: 'attendance',
  ALERT: 'alert',
  LEAVE: 'leave',
  INCIDENT: 'incident',
  SHIFT: 'shift',
  SYSTEM: 'system',
} as const;
export type NotificationCategoryType = (typeof NotificationCategory)[keyof typeof NotificationCategory];

export const NotificationPriority = {
  LOW: 'low',
  NORMAL: 'normal',
  HIGH: 'high',
  URGENT: 'urgent',
} as const;
export type NotificationPriorityType = (typeof NotificationPriority)[keyof typeof NotificationPriority];

export const AuditAction = {
  SHIFT_ASSIGNED: 'shift-assigned',
  LEAVE_APPROVED: 'leave-approved',
  LEAVE_REJECTED: 'leave-rejected',
  EMPLOYEE_UPDATED: 'employee-updated',
  EMPLOYEE_CREATED: 'employee-created',
  INCIDENT_RESOLVED: 'incident-resolved',
  SITE_UPDATED: 'site-updated',
  SITE_CREATED: 'site-created',
  ALERT_SENT: 'alert-sent',
} as const;
export type AuditActionType = (typeof AuditAction)[keyof typeof AuditAction];

export const AccountStatus = {
  ACTIVE: 'active',
  INACTIVE: 'inactive',
} as const;
export type AccountStatusType = (typeof AccountStatus)[keyof typeof AccountStatus];

export const SiteStatus = {
  ACTIVE: 'active',
  INACTIVE: 'inactive',
} as const;
export type SiteStatusType = (typeof SiteStatus)[keyof typeof SiteStatus];

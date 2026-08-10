// Domain entity type definitions

import type {
  ShiftStatusType, AlertStatusType, LeaveStatusType, LeaveTypeValue,
  IncidentStatusType, IncidentSeverityType, AttendanceStatusType,
  VerificationStatusType, NotificationCategoryType, NotificationPriorityType,
  AuditActionType, AccountStatusType, SiteStatusType,
} from '@/constants/enums';

// ─── Auth ───────────────────────────────────────────────
export type UserRole = 'employee' | 'admin';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
  designation?: string;
  department?: string;
  /** Whether a face template exists. False sends a new hire to /setup-photo.
   *  Server-derived — never trust a local flag for this. */
  faceEnrolled: boolean;
}

// ─── Employee ───────────────────────────────────────────
export interface Employee {
  /** Opaque UUID from the API — not the human-readable code (doc §5.5). */
  id: string;
  /** Human-readable code, e.g. "EMP001". This is what the UI displays. */
  employeeCode: string;
  name: string;
  email: string;
  phone: string;
  designation: string;
  department: string;
  assignedSiteId: string;
  faceEnrolled: boolean;
  status: AccountStatusType;
  avatar?: string;
  joinDate: string;
}

// ─── Site ───────────────────────────────────────────────
export interface Site {
  /** Opaque UUID. */
  id: string;
  /** Human-readable code, e.g. "S001" — what the admin table displays. */
  siteCode: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  radius: number;
  /** Supervisor's display name, resolved by join. */
  supervisor: string;
  /** FK to the supervising user — what the edit form's picker binds to. */
  supervisorId?: string;
  status: SiteStatusType;
  employeeCount: number;
}

// ─── Shift ──────────────────────────────────────────────
export interface Shift {
  /** Opaque UUID. */
  id: string;
  /** Human-readable code, e.g. "SH001" — what the admin table displays. */
  shiftCode: string;
  employeeId: string;
  employeeName: string;
  siteId: string;
  siteName: string;
  date: string;
  startTime: string;
  endTime: string;
  totalHours: number;
  alertCount: number;
  alertResponseTime: number;
  status: ShiftStatusType;
  notes?: string;
}

// ─── Attendance ─────────────────────────────────────────
export interface AttendanceRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  /** Joined for the monitoring table's ID column. */
  employeeCode?: string;
  designation?: string;
  phone?: string;
  siteId: string;
  siteName: string;
  siteAddress?: string;
  siteRadius?: number | null;
  shiftId: string;
  date: string;
  checkInTime: string | null;
  checkOutTime: string | null;
  totalHours: number | null;
  /** Tri-state: null means the check never ran. An absent employee has no
   *  verification rows, which is not the same as failing every check. */
  locationVerified: boolean | null;
  faceVerified: boolean | null;
  livenessVerified: boolean | null;
  matchScore?: number | null;
  status: AttendanceStatusType;
  verificationSessionId?: string;
}

// ─── Alert ──────────────────────────────────────────────
export interface Alert {
  id: string;
  /** Human-readable code, e.g. "AL001". */
  alertCode?: string;
  employeeId: string;
  employeeName: string;
  employeeCode?: string;
  /** Joined for the detail screen's Employee card. */
  designation?: string;
  phone?: string;
  siteId: string;
  siteName: string;
  /** Joined for the detail screen's Site card. */
  siteAddress?: string;
  siteRadius?: number | null;
  siteLatitude?: number | null;
  siteLongitude?: number | null;
  shiftId: string;
  shiftCode?: string;
  /** alert.message — rendered as the Notes panel. */
  message?: string;
  scheduledTime: string;
  responseDeadline: string;
  responseTime: string | null;
  status: AlertStatusType;
  /** Tri-state: null means the check never ran, so the table shows "—".
   *  A boolean alone could not distinguish "not attempted" from "failed". */
  locationVerified: boolean | null;
  faceVerified: boolean | null;
  livenessVerified: boolean | null;
  date: string;
}

// ─── Leave ──────────────────────────────────────────────
export interface LeaveRequest {
  id: string;
  employeeId: string;
  employeeName: string;
  /** Joined for the admin table's ID column. */
  employeeCode?: string;
  designation?: string;
  shiftId?: string;
  /** Joined for the detail screen's "SH001 · 08:00-16:00" line. */
  shiftCode?: string;
  shiftTime?: string;
  siteName: string;
  leaveDate: string;
  leaveType: LeaveTypeValue;
  reason: string;
  status: LeaveStatusType;
  adminRemarks?: string;
  submittedAt: string;
}

// ─── Incident ───────────────────────────────────────────
export interface Incident {
  id: string;
  /** Human-readable code, e.g. "INC001". */
  incidentCode?: string;
  title: string;
  description: string;
  employeeId: string;
  employeeName: string;
  /** Joined for the detail screen's reporter block. */
  employeeCode?: string;
  designation?: string;
  siteId: string;
  siteName: string;
  location?: string;
  severity: IncidentSeverityType;
  status: IncidentStatusType;
  date: string;
  time: string;
  adminRemarks?: string;
  hasPhoto: boolean;
}

// ─── Notification ───────────────────────────────────────
export interface Notification {
  id: string;
  title: string;
  description: string;
  category: NotificationCategoryType;
  priority: NotificationPriorityType;
  read: boolean;
  timestamp: string;
  relatedEntityId?: string;
  relatedEntityType?: string;
}

// ─── Audit Log ──────────────────────────────────────────
export interface AuditLogEntry {
  id: string;
  action: AuditActionType;
  actor: string;
  actorRole: UserRole;
  targetEntity: string;
  targetEntityType: string;
  details: string;
  timestamp: string;
}

// ─── Activity Timeline ─────────────────────────────────
export type ActivityEventType = 'check-in' | 'check-out' | 'alert-verified' | 'alert-missed' | 'incident-submitted' | 'leave-submitted' | 'shift-started' | 'shift-completed';

export interface ActivityTimelineEvent {
  id: string;
  employeeId: string;
  employeeName: string;
  type: ActivityEventType;
  title: string;
  description: string;
  timestamp: string;
  siteId?: string;
  siteName?: string;
}

// ─── Verification ───────────────────────────────────────
export interface GeofenceStatus {
  isInside: boolean;
  distance: number;
  allowedRadius: number;
  siteName: string;
  accuracy: 'high' | 'medium' | 'low';
}

// ─── Search ─────────────────────────────────────────────
export type SearchResultType = 'employee' | 'site' | 'shift';

export interface SearchResult {
  id: string;
  type: SearchResultType;
  title: string;
  subtitle: string;
  route: string;
}

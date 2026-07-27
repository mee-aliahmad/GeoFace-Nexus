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
}

// ─── Employee ───────────────────────────────────────────
export interface Employee {
  id: string;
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
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  radius: number;
  supervisor: string;
  status: SiteStatusType;
  employeeCount: number;
}

// ─── Shift ──────────────────────────────────────────────
export interface Shift {
  id: string;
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
  siteId: string;
  siteName: string;
  shiftId: string;
  date: string;
  checkInTime: string | null;
  checkOutTime: string | null;
  totalHours: number | null;
  locationVerified: boolean;
  faceVerified: boolean;
  livenessVerified: boolean;
  status: AttendanceStatusType;
  verificationSessionId?: string;
}

// ─── Alert ──────────────────────────────────────────────
export interface Alert {
  id: string;
  employeeId: string;
  employeeName: string;
  siteId: string;
  siteName: string;
  shiftId: string;
  scheduledTime: string;
  responseDeadline: string;
  responseTime: string | null;
  status: AlertStatusType;
  locationVerified: boolean;
  faceVerified: boolean;
  livenessVerified: boolean;
  date: string;
}

// ─── Leave ──────────────────────────────────────────────
export interface LeaveRequest {
  id: string;
  employeeId: string;
  employeeName: string;
  shiftId?: string;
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
  title: string;
  description: string;
  employeeId: string;
  employeeName: string;
  siteId: string;
  siteName: string;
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

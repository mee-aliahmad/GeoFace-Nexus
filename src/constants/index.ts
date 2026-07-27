// Application-wide constants

export const APP_NAME = 'GeoFace Nexus';
export const APP_VERSION = '1.0.0';

// Mock credentials for frontend-only auth
export const MOCK_CREDENTIALS = {
  employee: {
    id: 'EMP001',
    password: 'employee123',
  },
  admin: {
    email: 'admin@geofacenexus.com',
    password: 'admin123',
  },
} as const;

// Verification configuration
export const VERIFICATION_STEPS = ['geofence', 'liveness', 'face'] as const;
export const VERIFICATION_TIMEOUT_MS = 1500; // delay between simulation steps
export const VERIFICATION_TOTAL_STEPS = 3;

// Alert configuration
export const ALERT_RESPONSE_TIME_LIMIT = 600; // seconds (10 minutes)

// Leave configuration
export const MAX_LEAVE_DAYS_AHEAD = 90;

// Geofence configuration
export const GEOFENCE_DEFAULT_RADIUS = 100; // meters
export const GEOFENCE_MIN_RADIUS = 50;
export const GEOFENCE_MAX_RADIUS = 500;

// CSV Export
export const CSV_EXPORT_DELIMITER = ',';

// Pagination
export const DEFAULT_PAGE_SIZE = 10;

// Employee Routes
export const EMPLOYEE_ROUTES = {
  LOGIN: '/login',
  DASHBOARD: '/dashboard',
  SHIFTS: '/shifts',
  SHIFT_DETAIL: '/shifts/:id',
  CHECK_IN: '/check-in',
  CHECK_IN_VERIFY: '/check-in/verify',
  CHECK_IN_RESULT: '/check-in/result',
  ALERTS: '/alerts',
  ALERT_DETAIL: '/alerts/:id',
  ALERT_VERIFY: '/alerts/:id/verify',
  LEAVE: '/leave',
  INCIDENTS: '/incidents',
  INCIDENT_NEW: '/incidents/new',
  ATTENDANCE_HISTORY: '/attendance-history',
  PROFILE: '/profile',
  NOTIFICATIONS: '/notifications',
  HELP: '/help',
} as const;

// Admin Routes
export const ADMIN_ROUTES = {
  LOGIN: '/admin/login',
  DASHBOARD: '/admin/dashboard',
  EMPLOYEES: '/admin/employees',
  EMPLOYEE_NEW: '/admin/employees/new',
  EMPLOYEE_DETAIL: '/admin/employees/:id',
  EMPLOYEE_EDIT: '/admin/employees/edit/:id',
  SITES: '/admin/sites',
  SITE_NEW: '/admin/sites/new',
  SITE_DETAIL: '/admin/sites/:id',
  SHIFTS: '/admin/shifts',
  SHIFT_ASSIGN: '/admin/shifts/assign',
  ATTENDANCE: '/admin/attendance',
  ATTENDANCE_DETAIL: '/admin/attendance/:id',
  ALERTS: '/admin/alerts',
  LEAVES: '/admin/leaves',
  INCIDENTS: '/admin/incidents',
  REPORTS: '/admin/reports',
  VERIFICATION: '/admin/verification',
  AUDIT_LOG: '/admin/audit-log',
  SETTINGS: '/admin/settings',
} as const;

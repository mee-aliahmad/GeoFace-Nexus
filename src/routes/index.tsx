// Hash router, not browser router: inside the packaged Capacitor app the web
// layer is served from file://, where path-based routes 404 on reload. It also
// removes the SPA-rewrite requirement on the static host serving the iOS PWA.
import { createHashRouter, Navigate } from 'react-router-dom';
import { EmployeeLayout } from '@/layouts/EmployeeLayout';
import { AdminLayout } from '@/layouts/AdminLayout';
import { ProtectedRoute } from './ProtectedRoute';
import { useAuthStore } from '@/store/authStore';

// Employee Pages
import LoginPage from '@/pages/employee/LoginPage';
import SplashScreen from '@/pages/employee/SplashScreen';
import PermissionScreen from '@/pages/employee/PermissionScreen';
import ProfilePictureSetupScreen from '@/pages/employee/ProfilePictureSetupScreen';
import DashboardPage from '@/pages/employee/dashboard/DashboardPage';
import ShiftsPage from '@/pages/employee/shifts/ShiftsPage';
import ShiftDetailPage from '@/pages/employee/shifts/ShiftDetailPage';
import CheckInPage from '@/pages/employee/attendance/CheckInPage';
import CheckOutPage from '@/pages/employee/attendance/CheckOutPage';
import VerificationPage from '@/pages/employee/attendance/VerificationPage';
import AttendanceHistoryPage from '@/pages/employee/attendance/AttendanceHistoryPage';
import AlertsPage from '@/pages/employee/alerts/AlertsPage';
import SessionAlertPage from '@/pages/employee/alerts/SessionAlertPage';
import LeavePage from '@/pages/employee/leave/LeavePage';
import IncidentsPage from '@/pages/employee/incidents/IncidentsPage';
import IncidentReportPage from '@/pages/employee/incidents/IncidentReportPage';
import ProfilePage from '@/pages/employee/profile/ProfilePage';
import NotificationsPage from '@/pages/employee/notifications/NotificationsPage';
import HelpPage from '@/pages/employee/HelpPage';

// Admin Pages
import AdminLoginPage from '@/pages/admin/LoginPage';
import AdminDashboardPage from '@/pages/admin/dashboard/DashboardPage';
import EmployeeManagementPage from '@/pages/admin/employees/EmployeeManagementPage';
import EmployeeDetailPage from '@/pages/admin/employees/EmployeeDetailPage';
import AddEditEmployeePage from '@/pages/admin/employees/AddEditEmployeePage';
import FaceEnrollmentPage from '@/pages/admin/employees/FaceEnrollmentPage';
import SitesPage from '@/pages/admin/sites/SitesPage';
import SiteDetailPage from '@/pages/admin/sites/SiteDetailPage';
import AddEditSitePage from '@/pages/admin/sites/AddEditSitePage';
import ShiftManagementPage from '@/pages/admin/shifts/ShiftManagementPage';
import AssignShiftPage from '@/pages/admin/shifts/AssignShiftPage';
import AdminShiftDetailPage from '@/pages/admin/shifts/ShiftDetailPage';
import AttendanceMonitoringPage from '@/pages/admin/attendance/AttendanceMonitoringPage';
import AttendanceDetailPage from '@/pages/admin/attendance/AttendanceDetailPage';
import SessionAlertsPage from '@/pages/admin/alerts/SessionAlertsPage';
import SessionAlertDetailPage from '@/pages/admin/alerts/SessionAlertDetailPage';
import LeaveRequestsPage from '@/pages/admin/leaves/LeaveRequestsPage';
import LeaveRequestDetailPage from '@/pages/admin/leaves/LeaveRequestDetailPage';
import IncidentReportsPage from '@/pages/admin/incidents/IncidentReportsPage';
import IncidentDetailPage from '@/pages/admin/incidents/IncidentDetailPage';
import ReportsPage from '@/pages/admin/reports/ReportsPage';
import AuditLogPage from '@/pages/admin/audit/AuditLogPage';
import SettingsPage from '@/pages/admin/settings/SettingsPage';
import AdminNotificationsPage from '@/pages/admin/notifications/AdminNotificationsPage';


/** Sends the visitor wherever their role belongs. */
function RoleAwareRedirect() {
  const { isAuthenticated, role } = useAuthStore();
  if (isAuthenticated && role === 'admin') return <Navigate to="/admin/dashboard" replace />;
  if (isAuthenticated && role === 'employee') return <Navigate to="/dashboard" replace />;
  return <Navigate to="/login" replace />;
}

export const router = createHashRouter([
  // Root → Splash Screen
  { path: '/', element: <SplashScreen /> },

  // Employee Login (no layout)
  { path: '/login', element: <LoginPage /> },

  // Permission Screen (after login, before dashboard)
  { path: '/permissions', element: <ProtectedRoute requiredRole="employee" allowUnenrolled><PermissionScreen /></ProtectedRoute> },
  { path: '/setup-photo', element: <ProtectedRoute requiredRole="employee" allowUnenrolled><ProfilePictureSetupScreen /></ProtectedRoute> },

  // Employee App
  {
    element: <ProtectedRoute requiredRole="employee"><EmployeeLayout /></ProtectedRoute>,
    children: [
      { path: '/dashboard', element: <DashboardPage /> },
      { path: '/shifts', element: <ShiftsPage /> },
      { path: '/shifts/:id', element: <ShiftDetailPage /> },
      { path: '/check-in', element: <CheckInPage /> },
      { path: '/check-out', element: <CheckOutPage /> },
      { path: '/attendance-history', element: <AttendanceHistoryPage /> },
      { path: '/alerts', element: <AlertsPage /> },
      { path: '/alerts/:id', element: <SessionAlertPage /> },
      { path: '/leave', element: <LeavePage /> },
      { path: '/incidents', element: <IncidentsPage /> },
      { path: '/incidents/new', element: <IncidentReportPage /> },
      { path: '/profile', element: <ProfilePage /> },
      { path: '/notifications', element: <NotificationsPage /> },
      { path: '/help', element: <HelpPage /> },
    ],
  },

  // Employee Verification (fullscreen, no bottom nav)
  {
    element: <ProtectedRoute requiredRole="employee"><EmployeeLayout /></ProtectedRoute>,
    children: [
      { path: '/check-in/verify', element: <VerificationPage /> },
      { path: '/check-out/verify', element: <VerificationPage /> },
    ],
  },

  // Admin Login (no layout)
  { path: '/admin/login', element: <AdminLoginPage /> },

  // Admin Dashboard
  {
    element: <ProtectedRoute requiredRole="admin"><AdminLayout /></ProtectedRoute>,
    children: [
      { path: '/admin/dashboard', element: <AdminDashboardPage /> },
      { path: '/admin/employees', element: <EmployeeManagementPage /> },
      { path: '/admin/employees/new', element: <AddEditEmployeePage /> },
      { path: '/admin/employees/edit/:id', element: <AddEditEmployeePage /> },
      { path: '/admin/employees/face-enroll', element: <FaceEnrollmentPage /> },
      { path: '/admin/employees/:id', element: <EmployeeDetailPage /> },
      { path: '/admin/sites', element: <SitesPage /> },
      { path: '/admin/sites/new', element: <AddEditSitePage /> },
      { path: '/admin/sites/edit/:id', element: <AddEditSitePage /> },
      { path: '/admin/sites/:id', element: <SiteDetailPage /> },
      { path: '/admin/shifts', element: <ShiftManagementPage /> },
      { path: '/admin/shifts/assign', element: <AssignShiftPage /> },
      { path: '/admin/shifts/edit/:id', element: <AssignShiftPage /> },
      { path: '/admin/shifts/:id', element: <AdminShiftDetailPage /> },
      { path: '/admin/attendance', element: <AttendanceMonitoringPage /> },
      { path: '/admin/attendance/:id', element: <AttendanceDetailPage /> },
      { path: '/admin/alerts', element: <SessionAlertsPage /> },
      { path: '/admin/alerts/:id', element: <SessionAlertDetailPage /> },
      { path: '/admin/leaves', element: <LeaveRequestsPage /> },
      { path: '/admin/leaves/:id', element: <LeaveRequestDetailPage /> },
      { path: '/admin/incidents', element: <IncidentReportsPage /> },
      { path: '/admin/incidents/:id', element: <IncidentDetailPage /> },
      { path: '/admin/reports', element: <ReportsPage /> },
      { path: '/admin/audit-log', element: <AuditLogPage /> },
      { path: '/admin/notifications', element: <AdminNotificationsPage /> },
      { path: '/admin/settings', element: <SettingsPage /> },
    ],
  },

  // Catch-all — role-aware, so a signed-in admin hitting a bad URL lands on
  // the admin dashboard instead of the employee login.
  { path: '*', element: <RoleAwareRedirect /> },
]);

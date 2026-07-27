# GeoFace Nexus — Web Admin Dashboard

## Context
The project already has a complete mobile employee-side app (390px, state-based navigation, ~20 screens). The user now wants to add a full web admin dashboard (1440px) with 20 screens covering employee management, sites/geofences, shifts, attendance monitoring, session alerts, leave requests, incident reports, reports, notifications, and settings.

## Approach
Add the admin dashboard as a parallel "mode" inside the same React app. A simple role selector on a landing page (or URL param) switches between **Employee Mobile App** and **Admin Dashboard**. The admin dashboard gets its own layout (fixed sidebar + top header) and its own screen router, completely separate from the mobile screens.

No React Router needed — keep the existing state-based pattern, just add `adminScreen` state.

## Color & Design Tokens
Reuse the existing theme.css tokens:
- Primary: `#1E3A8A` (deep navy blue)
- Success/Secondary: `#10B981` (green — verified, present, approved)
- Warning: `#F59E0B` (amber — pending, late)
- Danger: `#EF4444` (red — failed, absent, critical)
- Background: `#F7F8FA`
- Card: `#ffffff`
- Font: Inter (already loaded)

## Files to Create

### Layout Components (`src/app/components/admin/`)
- `AdminLayout.tsx` — Fixed sidebar + top header wrapper
- `AdminSidebar.tsx` — 12-item nav (Dashboard, Employees, Sites, Shifts, Attendance, Session Alerts, Leave Requests, Incident Reports, Reports, Notifications, Settings, Logout)
- `AdminHeader.tsx` — Search bar, notification bell, admin avatar, date/time

### Shared UI (`src/app/components/admin/ui/`)
- `SummaryCard.tsx` — Stats card (icon, number, label, trend)
- `DataTable.tsx` — Reusable sortable table with pagination
- `StatusBadge.tsx` — Admin-specific badges (Verified, Failed, Pending, Missed, Approved, Rejected, Active, Inactive, severity levels)
- `FilterBar.tsx` — Search + dropdown filters row
- `Modal.tsx` — Reusable modal dialog

### Admin Screens (`src/app/components/admin/screens/`)
1. `AdminLoginScreen.tsx` — Logo, email/password, login button
2. `DashboardScreen.tsx` — 9 summary cards, attendance chart (Recharts), active shifts table, recent failures, quick actions
3. `EmployeeManagementScreen.tsx` — Employee table with filters, Add/Export buttons
4. `AddEditEmployeeScreen.tsx` — Employee form (modal or full screen)
5. `FaceEnrollmentScreen.tsx` — Camera/upload, 3-angle capture progress
6. `SitesGeofencesScreen.tsx` — Site table/cards, map preview placeholder
7. `AddEditSiteScreen.tsx` — Site form with circular geofence preview
8. `ShiftManagementScreen.tsx` — Shifts table with status badges
9. `AssignShiftScreen.tsx` — Shift assignment form + summary card
10. `AttendanceMonitoringScreen.tsx` — Detailed attendance table with verification status badges
11. `AttendanceDetailScreen.tsx` — Full attendance record + timeline
12. `SessionAlertsScreen.tsx` — Alerts table + Send Manual Alert button
13. `LeaveRequestsAdminScreen.tsx` — Leave requests table with Approve/Reject actions
14. `LeaveRequestDetailScreen.tsx` — Leave detail + admin remarks + action buttons
15. `IncidentReportsAdminScreen.tsx` — Incidents table with severity badges
16. `IncidentDetailAdminScreen.tsx` — Full incident + evidence + status update buttons
17. `ReportsScreen.tsx` — Report type cards + date/employee/site filters + Export buttons
18. `NotificationsAdminScreen.tsx` — Notification feed with read/unread states
19. `SettingsScreen.tsx` — Profile, company info, alert config, attendance rules, password change

### App.tsx Changes
- Add `appMode: 'mobile' | 'admin'` state
- Add `adminScreen` state union type for all 19 admin screens
- Add a small mode-switcher at the top level (dev tool or landing)
- Render `<AdminLayout>` with the appropriate admin screen when `appMode === 'admin'`

## Key Implementation Details

### Dashboard Summary Cards (9 cards in 3-column grid)
Total Employees, Active Sites, Today's Shifts, Checked In, Absent, Pending Alerts, Missed Alerts, Pending Leave Requests, High Severity Incidents

### Attendance Chart
Use Recharts `BarChart` or `AreaChart` for today's attendance overview (Present/Absent/Late breakdown by hour or by site)

### Tables
All tables follow: filter bar on top → table with column headers → status badge cells → action buttons (View/Edit/Delete) → pagination

### Modal Pattern
`SendManualAlertModal` is the only modal initially called out; reuse the existing `Dialog` Radix component already installed

### Map Preview
Use a styled `<div>` with a CSS circle overlay to represent geofence boundary (no external map lib needed unless already installed)

## Verification
1. Switch `appMode` to `'admin'` — admin login screen renders full-width (no 390px constraint)
2. Log in → Dashboard shows 9 summary cards, chart, and tables
3. Navigate all 12 sidebar items → each screen renders with correct data
4. Employee table filters work; Add Employee form opens
5. Attendance table shows status badges (Verified, Failed, Outside Geofence)
6. Leave requests show Approve/Reject buttons
7. Incident reports show severity color badges
8. Reports screen has export button placeholders
9. Settings screen renders all sections

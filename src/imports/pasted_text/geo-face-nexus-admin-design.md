Design a complete professional web admin dashboard UI/UX for a workforce attendance and site monitoring system named “GeoFace Nexus”.

GeoFace Nexus is an AI-based geo-verified employee attendance system used by organizations that assign employees to remote sites, client locations, security posts, construction sites, and field duties. The admin dashboard is used by HR managers, operations managers, security company admins, supervisors, and business owners to manage employees, sites, geofences, shifts, attendance, alerts, leave requests, and incident reports.

The design must be clean, professional, modern, and suitable for Pakistani security companies, facility management companies, construction firms, maintenance service providers, and corporate field teams. The dashboard should feel secure, reliable, and easy to operate by non-technical admin staff.

Project Name: GeoFace Nexus
Platform: Web Admin Dashboard
Target users: Admin, HR manager, operations manager, site supervisor, company owner
Design style: Corporate, modern, clean, professional, secure
Layout size: Desktop dashboard, 1440px width
Use Auto Layout, reusable components, cards, tables, filters, forms, and modal dialogs.

Color Direction:
- Primary color: Deep navy blue or dark blue for trust and security
- Secondary color: Green for verified, present, approved, success
- Warning color: Orange/amber for pending, late, warning
- Danger color: Red for failed verification, absent, missed alert, high severity incident
- Background: Light grey or off-white
- Cards: White cards with rounded corners and soft shadows
- Text: Dark grey/black with strong readability
- Icons: Simple line icons for dashboard, employees, location, calendar, alerts, face scan, reports, settings

Typography:
Use a clean sans-serif font such as Inter, Roboto, or Poppins.
Use bold headings, readable table text, clear labels, and professional spacing.

Main Layout:
Create a fixed left sidebar navigation and a top header bar.

Sidebar Navigation:
1. Dashboard
2. Employees
3. Sites & Geofences
4. Shifts
5. Attendance
6. Session Alerts
7. Leave Requests
8. Incident Reports
9. Reports
10. Notifications
11. Settings
12. Logout

Top Header:
- Search bar
- Notification bell
- Admin profile avatar
- Admin name and role
- Current date/time

Create the following screens in detail:

1. Admin Login Screen
- GeoFace Nexus logo
- Email input
- Password input
- Login button
- Forgot password link
- Secure login message
- Professional clean background

2. Main Dashboard Screen
Show summary cards:
- Total Employees
- Active Sites
- Today’s Shifts
- Employees Checked In
- Employees Absent
- Pending Alerts
- Missed Alerts
- Pending Leave Requests
- High Severity Incidents

Also include:
- Today’s attendance overview chart
- Active shifts table
- Recent verification failures
- Recent incident reports
- Quick action buttons:
  - Add Employee
  - Add Site
  - Assign Shift
  - Send Manual Alert

3. Employee Management Screen
Create a table showing:
- Employee ID
- Name
- Role/designation
- Phone
- Assigned site
- Face enrollment status
- Account status
- Actions: View, Edit, Deactivate

Add filters:
- Search by name or employee ID
- Filter by role
- Filter by active/inactive status
- Filter by face enrolled/not enrolled

Add buttons:
- Add New Employee
- Register Face
- Export Employees

4. Add/Edit Employee Screen
Create a form with:
- Full name
- Employee ID
- Email
- Phone number
- Designation
- Department/company
- Password
- Upload profile photo
- Account status
- Save button
- Cancel button

5. Face Enrollment Screen
This screen is used by admin to register employee face data.
Show:
- Employee details card
- Camera/upload image section
- Instructions:
  - Capture front face
  - Capture slightly left face
  - Capture slightly right face
- Face enrollment progress
- Face quality status
- Button: Save Face Data
- Status badge: Face Enrolled / Not Enrolled

6. Sites & Geofences Screen
Create a table/card view showing:
- Site name
- Address
- Latitude
- Longitude
- Geofence radius
- Assigned employees
- Site status
- Actions: View, Edit, Delete

Add buttons:
- Add New Site
- View on Map

Add filters:
- Search site
- Filter by active/inactive site

7. Add/Edit Site Screen
Create a form with:
- Site name
- Site address
- Latitude
- Longitude
- Geofence radius in meters
- Site supervisor/contact person
- Site status
- Map preview area
- Button: Save Site

The map preview should show a circular geofence boundary around the selected location.

8. Shift Management Screen
Create a table showing:
- Shift ID
- Employee name
- Site name
- Date
- Start time
- End time
- Total hours
- Alert count
- Shift status: Upcoming, Active, Completed, Missed
- Actions: View, Edit, Cancel

Add buttons:
- Assign New Shift
- Generate Alerts

Add filters:
- Date filter
- Employee filter
- Site filter
- Shift status filter

9. Assign Shift Screen
Create a form with:
- Select employee
- Select site
- Select date
- Start time
- End time
- Number of random session alerts
- Alert response time limit
- Notes
- Button: Assign Shift

Show a small summary card:
- Employee selected
- Site selected
- Total shift hours
- Number of alerts

10. Attendance Monitoring Screen
Create a detailed attendance table showing:
- Employee name
- Employee ID
- Site name
- Shift date
- Check-in time
- Check-out time
- Total hours
- Location verification status
- Face verification status
- Liveness verification status
- Attendance status: Present, Absent, Late, Completed, Failed
- Actions: View Details

Add filters:
- Date range
- Employee
- Site
- Verification status
- Attendance status

Use status badges:
- Verified
- Failed
- Outside Geofence
- Face Not Matched
- Liveness Failed

11. Attendance Detail Screen
Show complete record:
- Employee details
- Site details
- Shift details
- Check-in verification result
- Check-out verification result
- Location status
- Face recognition result
- Liveness detection result
- Total working hours
- Missed alerts count
- Timeline of attendance events

12. Session Alerts Screen
Create a table showing:
- Alert ID
- Employee name
- Site
- Shift
- Scheduled alert time
- Response deadline
- Response time
- Alert status: Verified, Pending, Missed, Failed, Late
- Location verification
- Face verification
- Liveness verification
- Actions: View Details

Add button:
- Send Manual Alert

Add filters:
- Alert status
- Employee
- Site
- Date

13. Send Manual Alert Modal
Create a modal/dialog with:
- Select employee
- Select active shift
- Response time limit
- Message/note
- Button: Send Alert
- Cancel button

14. Leave Requests Screen
Create a table/card layout showing:
- Employee name
- Employee ID
- Shift/site
- Leave date
- Leave type
- Reason
- Request status: Pending, Approved, Rejected
- Admin remarks
- Actions: Approve, Reject, View

Add filters:
- Pending
- Approved
- Rejected
- Date range

15. Leave Request Detail Screen
Show:
- Employee details
- Shift details
- Leave reason
- Leave date
- Status
- Admin remarks box
- Approve button
- Reject button

16. Incident Reports Screen
Create a table/card layout showing:
- Incident title
- Employee name
- Site name
- Date/time
- Severity: Low, Medium, High, Critical
- Incident status: Submitted, Under Review, Resolved
- Actions: View Details

Add filters:
- Severity level
- Site
- Employee
- Status
- Date range

17. Incident Detail Screen
Show:
- Incident title
- Description
- Employee details
- Site details
- Severity badge
- Date/time
- Uploaded image/evidence area
- Current status
- Admin remarks
- Button: Mark Under Review
- Button: Mark Resolved

18. Reports Screen
Create report cards and filters for:
- Daily Attendance Report
- Monthly Attendance Report
- Employee-wise Report
- Site-wise Report
- Missed Alert Report
- Leave Report
- Incident Report

Add:
- Date range filter
- Employee filter
- Site filter
- Export PDF button
- Export CSV button

19. Notifications Screen
Show admin notifications:
- Employee checked in
- Employee missed alert
- Face verification failed
- Leave request submitted
- Incident reported
- Shift completed
- Employee outside geofence

Each notification should show:
- Icon
- Title
- Description
- Time
- Read/unread state

20. Settings Screen
Include:
- Admin profile settings
- Company information
- Alert configuration
- Attendance rules
- Geofence accuracy settings
- Password change
- Role/access settings

Important UX Requirements:
- Dashboard should be easy for admins to understand quickly.
- Tables should be clean, readable, and filterable.
- Use clear status badges for Verified, Pending, Failed, Missed, Approved, Rejected, Active, Inactive.
- Use professional colors and avoid playful UI.
- Make important alerts visually clear but not overly dramatic.
- Admin should easily understand which employee is present, absent, outside geofence, or failed verification.
- Use cards for summaries and tables for detailed records.
- Use consistent spacing, icons, buttons, and labels.

Reusable Components:
- Sidebar navigation
- Top header bar
- Summary card
- Status badge
- Data table
- Search and filter bar
- Primary button
- Secondary button
- Danger button
- Form input
- Dropdown field
- Date picker
- Modal dialog
- Employee card
- Site card
- Shift card
- Attendance status row
- Alert status row
- Incident severity badge
- Empty state
- Error state

Main Admin Flow:
1. Admin logs in
2. Admin adds employees
3. Admin registers employee face data
4. Admin adds sites and defines geofence radius
5. Admin assigns shifts to employees
6. Employee marks attendance from mobile app
7. Admin monitors attendance and verification results
8. Admin views random session alert responses
9. Admin approves/rejects leave requests
10. Admin reviews incident reports
11. Admin generates reports

Final output should include a complete professional web dashboard UI kit and all major admin-side screens for GeoFace Nexus.
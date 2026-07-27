import type { Notification } from '@/types';

export const notifications: Notification[] = [
  // Attendance
  { id: 'NTF001', title: 'Check-In Confirmed', description: 'Your attendance has been marked at Central Plaza Shopping Mall', category: 'attendance', priority: 'normal', read: true, timestamp: '2026-06-20T08:02:00' },
  { id: 'NTF002', title: 'Employee Checked In', description: 'Ahmed Raza checked in at City Bank HQ at 08:05 AM', category: 'attendance', priority: 'normal', read: false, timestamp: '2026-06-20T08:05:00' },
  { id: 'NTF003', title: 'Late Check-In Detected', description: 'Bilal Khan checked in 15 minutes late at Gulberg Mall', category: 'attendance', priority: 'high', read: false, timestamp: '2026-06-20T09:15:00' },
  // Alerts
  { id: 'NTF004', title: 'Session Alert', description: 'You have a session verification alert. Please respond within 10 minutes.', category: 'alert', priority: 'urgent', read: false, timestamp: '2026-06-20T16:00:00', relatedEntityId: 'ALT004', relatedEntityType: 'alert' },
  { id: 'NTF005', title: 'Alert Missed', description: 'Bilal Khan missed session alert at Gulberg Mall at 11:00 AM', category: 'alert', priority: 'high', read: false, timestamp: '2026-06-20T11:10:00', relatedEntityId: 'ALT009', relatedEntityType: 'alert' },
  { id: 'NTF006', title: 'Alert Verified', description: 'Session alert verified successfully at 10:03 AM', category: 'alert', priority: 'low', read: true, timestamp: '2026-06-20T10:03:00' },
  // Leave
  { id: 'NTF007', title: 'Leave Request Submitted', description: 'Ahmed Raza submitted a sick leave request for June 25', category: 'leave', priority: 'normal', read: false, timestamp: '2026-06-20T09:30:00', relatedEntityId: 'LV001', relatedEntityType: 'leave' },
  { id: 'NTF008', title: 'Leave Approved', description: 'Your leave request for June 15 has been approved', category: 'leave', priority: 'normal', read: true, timestamp: '2026-06-14T10:30:00' },
  { id: 'NTF009', title: 'Leave Rejected', description: 'Your leave request for June 17 has been rejected. Reason: Critical shift day.', category: 'leave', priority: 'high', read: true, timestamp: '2026-06-16T09:00:00' },
  // Incidents
  { id: 'NTF010', title: 'Incident Reported', description: 'Critical incident reported at Gulberg Mall — Unauthorized entry attempt', category: 'incident', priority: 'urgent', read: false, timestamp: '2026-06-20T12:01:00', relatedEntityId: 'INC-1003', relatedEntityType: 'incident' },
  { id: 'NTF011', title: 'Incident Under Review', description: 'Your incident report "Suspicious activity near back entrance" is now under review', category: 'incident', priority: 'normal', read: true, timestamp: '2026-06-20T09:00:00' },
  { id: 'NTF012', title: 'Incident Resolved', description: 'Incident "Fire alarm triggered in B-wing" has been resolved', category: 'incident', priority: 'normal', read: true, timestamp: '2026-06-19T17:00:00' },
  // Shift
  { id: 'NTF013', title: 'Shift Assigned', description: 'New shift assigned: Tech Park Office Complex, June 21, 09:00-18:00', category: 'shift', priority: 'normal', read: false, timestamp: '2026-06-20T07:00:00', relatedEntityId: 'SH005', relatedEntityType: 'shift' },
  { id: 'NTF014', title: 'Shift Completed', description: 'Kamran Ali completed shift at Expo Center successfully', category: 'shift', priority: 'low', read: true, timestamp: '2026-06-19T15:00:00' },
  { id: 'NTF015', title: 'Shift Reminder', description: 'Your shift at Central Plaza Shopping Mall starts in 1 hour', category: 'shift', priority: 'high', read: true, timestamp: '2026-06-20T07:00:00' },
  // System
  { id: 'NTF016', title: 'Face Verification Failed', description: 'Hassan Mir — face not matched at Plaza Hotel', category: 'system', priority: 'high', read: false, timestamp: '2026-06-19T09:14:00' },
  { id: 'NTF017', title: 'Employee Outside Geofence', description: 'Sara Ahmed detected outside geofence boundary at Expo Center', category: 'system', priority: 'urgent', read: false, timestamp: '2026-06-19T14:30:00' },
  { id: 'NTF018', title: 'System Update', description: 'GeoFace Nexus has been updated to version 1.0. New features include improved verification.', category: 'system', priority: 'low', read: true, timestamp: '2026-06-18T00:00:00' },
  { id: 'NTF019', title: 'Weekly Report Ready', description: 'Your weekly attendance report is ready for download', category: 'system', priority: 'normal', read: true, timestamp: '2026-06-17T08:00:00' },
  { id: 'NTF020', title: 'Absent Today', description: 'Zara Malik has not checked in for today\'s shift at Askari Tower', category: 'attendance', priority: 'high', read: false, timestamp: '2026-06-20T13:00:00' },
];

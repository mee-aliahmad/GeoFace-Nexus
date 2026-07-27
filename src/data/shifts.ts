import type { Shift } from '@/types';

export const shifts: Shift[] = [
  // Active shifts (today)
  { id: 'SH001', employeeId: 'EMP001', employeeName: 'Ali Rahman', siteId: 'S008', siteName: 'Central Plaza Shopping Mall', date: '2026-06-20', startTime: '08:00', endTime: '20:00', totalHours: 12, alertCount: 6, alertResponseTime: 10, status: 'active', notes: 'Main entrance duty' },
  { id: 'SH002', employeeId: 'EMP002', employeeName: 'Ahmed Raza', siteId: 'S001', siteName: 'City Bank HQ', date: '2026-06-20', startTime: '08:00', endTime: '16:00', totalHours: 8, alertCount: 4, alertResponseTime: 10, status: 'active' },
  { id: 'SH003', employeeId: 'EMP003', employeeName: 'Bilal Khan', siteId: 'S002', siteName: 'Gulberg Mall', date: '2026-06-20', startTime: '09:00', endTime: '17:00', totalHours: 8, alertCount: 3, alertResponseTime: 10, status: 'active' },
  { id: 'SH004', employeeId: 'EMP005', employeeName: 'Zara Malik', siteId: 'S004', siteName: 'Askari Tower', date: '2026-06-20', startTime: '12:00', endTime: '20:00', totalHours: 8, alertCount: 3, alertResponseTime: 10, status: 'active' },
  // Upcoming shifts
  { id: 'SH005', employeeId: 'EMP001', employeeName: 'Ali Rahman', siteId: 'S007', siteName: 'Tech Park Office Complex', date: '2026-06-21', startTime: '09:00', endTime: '18:00', totalHours: 9, alertCount: 4, alertResponseTime: 10, status: 'upcoming' },
  { id: 'SH006', employeeId: 'EMP001', employeeName: 'Ali Rahman', siteId: 'S008', siteName: 'Central Plaza Shopping Mall', date: '2026-06-22', startTime: '08:00', endTime: '20:00', totalHours: 12, alertCount: 6, alertResponseTime: 10, status: 'upcoming' },
  { id: 'SH007', employeeId: 'EMP004', employeeName: 'Farrukh Ali', siteId: 'S003', siteName: 'DHA Warehouse', date: '2026-06-21', startTime: '10:00', endTime: '18:00', totalHours: 8, alertCount: 3, alertResponseTime: 10, status: 'upcoming' },
  { id: 'SH008', employeeId: 'EMP008', employeeName: 'Kamran Ali', siteId: 'S006', siteName: 'Expo Center', date: '2026-06-21', startTime: '07:00', endTime: '15:00', totalHours: 8, alertCount: 4, alertResponseTime: 10, status: 'upcoming' },
  // Completed shifts
  { id: 'SH009', employeeId: 'EMP001', employeeName: 'Ali Rahman', siteId: 'S008', siteName: 'Central Plaza Shopping Mall', date: '2026-06-19', startTime: '08:00', endTime: '20:00', totalHours: 12, alertCount: 6, alertResponseTime: 10, status: 'completed' },
  { id: 'SH010', employeeId: 'EMP001', employeeName: 'Ali Rahman', siteId: 'S008', siteName: 'Central Plaza Shopping Mall', date: '2026-06-18', startTime: '08:00', endTime: '20:00', totalHours: 12, alertCount: 6, alertResponseTime: 10, status: 'completed' },
  { id: 'SH011', employeeId: 'EMP002', employeeName: 'Ahmed Raza', siteId: 'S001', siteName: 'City Bank HQ', date: '2026-06-19', startTime: '08:00', endTime: '16:00', totalHours: 8, alertCount: 4, alertResponseTime: 10, status: 'completed' },
  { id: 'SH012', employeeId: 'EMP003', employeeName: 'Bilal Khan', siteId: 'S002', siteName: 'Gulberg Mall', date: '2026-06-19', startTime: '09:00', endTime: '17:00', totalHours: 8, alertCount: 3, alertResponseTime: 10, status: 'completed' },
  { id: 'SH013', employeeId: 'EMP005', employeeName: 'Zara Malik', siteId: 'S004', siteName: 'Askari Tower', date: '2026-06-18', startTime: '12:00', endTime: '20:00', totalHours: 8, alertCount: 3, alertResponseTime: 10, status: 'completed' },
  { id: 'SH014', employeeId: 'EMP007', employeeName: 'Sara Ahmed', siteId: 'S006', siteName: 'Expo Center', date: '2026-06-19', startTime: '08:00', endTime: '16:00', totalHours: 8, alertCount: 4, alertResponseTime: 10, status: 'completed' },
  { id: 'SH015', employeeId: 'EMP008', employeeName: 'Kamran Ali', siteId: 'S006', siteName: 'Expo Center', date: '2026-06-19', startTime: '07:00', endTime: '15:00', totalHours: 8, alertCount: 4, alertResponseTime: 10, status: 'completed' },
  // Missed
  { id: 'SH016', employeeId: 'EMP006', employeeName: 'Hassan Mir', siteId: 'S005', siteName: 'Plaza Hotel', date: '2026-06-19', startTime: '08:00', endTime: '16:00', totalHours: 8, alertCount: 3, alertResponseTime: 10, status: 'missed' },
  { id: 'SH017', employeeId: 'EMP009', employeeName: 'Nadia Hasan', siteId: 'S003', siteName: 'DHA Warehouse', date: '2026-06-18', startTime: '10:00', endTime: '18:00', totalHours: 8, alertCount: 3, alertResponseTime: 10, status: 'missed' },
  // More upcoming
  { id: 'SH018', employeeId: 'EMP010', employeeName: 'Tariq Mehmood', siteId: 'S002', siteName: 'Gulberg Mall', date: '2026-06-22', startTime: '09:00', endTime: '17:00', totalHours: 8, alertCount: 3, alertResponseTime: 10, status: 'upcoming' },
  { id: 'SH019', employeeId: 'EMP003', employeeName: 'Bilal Khan', siteId: 'S002', siteName: 'Gulberg Mall', date: '2026-06-21', startTime: '09:00', endTime: '17:00', totalHours: 8, alertCount: 3, alertResponseTime: 10, status: 'upcoming' },
  { id: 'SH020', employeeId: 'EMP007', employeeName: 'Sara Ahmed', siteId: 'S006', siteName: 'Expo Center', date: '2026-06-20', startTime: '08:00', endTime: '16:00', totalHours: 8, alertCount: 4, alertResponseTime: 10, status: 'active' },
];

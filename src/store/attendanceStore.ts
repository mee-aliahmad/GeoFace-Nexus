import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { persistConfig } from './persistConfig';
import type { AttendanceRecord } from '@/types';
import { attendanceRecords as initialRecords } from '@/data/attendance';

interface AttendanceState {
  records: AttendanceRecord[];
  checkIn: (shiftId: string, employeeId: string, employeeName: string, siteId: string, siteName: string) => { success: boolean; error?: string };
  checkOut: (shiftId: string) => { success: boolean; error?: string };
  getEmployeeRecords: (employeeId: string) => AttendanceRecord[];
  getTodayRecord: (employeeId: string) => AttendanceRecord | undefined;
  isCheckedIn: (employeeId: string) => boolean;
}

export const useAttendanceStore = create<AttendanceState>()(
  persist(
    (set, get) => ({
      records: initialRecords,
      checkIn: (shiftId, employeeId, employeeName, siteId, siteName) => {
        const existing = get().records.find((r) => r.shiftId === shiftId && r.checkInTime);
        if (existing) return { success: false, error: 'Already checked in for this shift' };
        const now = new Date();
        const record: AttendanceRecord = {
          id: `ATT-${Date.now()}`, employeeId, employeeName, siteId, siteName, shiftId,
          date: now.toISOString().split('T')[0],
          checkInTime: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
          checkOutTime: null, totalHours: null,
          locationVerified: true, faceVerified: true, livenessVerified: true, status: 'present',
        };
        set((state) => ({ records: [record, ...state.records] }));
        return { success: true };
      },
      checkOut: (shiftId) => {
        const record = get().records.find((r) => r.shiftId === shiftId && r.checkInTime && !r.checkOutTime);
        if (!record) return { success: false, error: 'Must check in first' };
        const now = new Date();
        const checkOutTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const [ih, im] = record.checkInTime!.split(':').map(Number);
        const totalHours = Math.round(((now.getHours() * 60 + now.getMinutes()) - (ih * 60 + im)) / 60 * 10) / 10;
        set((state) => ({
          records: state.records.map((r) =>
            r.id === record.id ? { ...r, checkOutTime, totalHours: Math.max(0, totalHours) } : r
          ),
        }));
        return { success: true };
      },
      getEmployeeRecords: (employeeId) => get().records.filter((r) => r.employeeId === employeeId),
      getTodayRecord: (employeeId) => {
        const today = new Date().toISOString().split('T')[0];
        return get().records.find((r) => r.employeeId === employeeId && r.date === today);
      },
      isCheckedIn: (employeeId) => {
        const today = new Date().toISOString().split('T')[0];
        return get().records.some((r) => r.employeeId === employeeId && r.date === today && r.checkInTime && !r.checkOutTime);
      },
    }),
    persistConfig('geoface-attendance')
  )
);

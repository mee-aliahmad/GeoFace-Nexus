import { create } from 'zustand';
import type { AttendanceRecord } from '@/types';
import { api } from '@/lib/api';

interface AttendanceState {
  records: AttendanceRecord[];
  loading: boolean;
  error: string | null;
  fetch: () => Promise<void>;
  getEmployeeRecords: (employeeId: string) => AttendanceRecord[];
  getTodayRecord: (employeeId: string) => AttendanceRecord | undefined;
  isCheckedIn: (employeeId: string) => boolean;
}

/**
 * Read-only. Attendance rows are created by the verification pipeline
 * (POST /check-in, see src/features/verification), never by a plain store
 * mutation: a mark is only meaningful alongside its geofence and face evidence,
 * so there is deliberately no way to write one from here.
 */
export const useAttendanceStore = create<AttendanceState>()((set, get) => ({
  records: [],
  loading: false,
  error: null,

  fetch: async () => {
    set({ loading: true, error: null });
    const result = await api.get<AttendanceRecord[]>('/attendance');
    if (result.success && result.data) set({ records: result.data, loading: false });
    else set({ loading: false, error: result.error ?? 'Could not load attendance' });
  },

  getEmployeeRecords: (employeeId) => get().records.filter((r) => r.employeeId === employeeId),

  getTodayRecord: (employeeId) => {
    const today = new Date().toISOString().split('T')[0];
    return get().records.find((r) => r.employeeId === employeeId && r.date === today);
  },

  isCheckedIn: (employeeId) => {
    const record = get().getTodayRecord(employeeId);
    return Boolean(record?.checkInTime && !record.checkOutTime);
  },
}));

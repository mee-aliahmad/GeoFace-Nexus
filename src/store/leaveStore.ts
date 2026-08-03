import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { persistConfig } from './persistConfig';
import type { LeaveRequest } from '@/types';
import { leaveRequests as initialLeaves } from '@/data/leaves';

interface LeaveState {
  leaves: LeaveRequest[];
  submitLeave: (data: Omit<LeaveRequest, 'id' | 'status' | 'submittedAt'>) => { success: boolean; error?: string };
  approveLeave: (id: string, remarks: string) => void;
  rejectLeave: (id: string, remarks: string) => void;
  getEmployeeLeaves: (employeeId: string) => LeaveRequest[];
  getPendingLeaves: () => LeaveRequest[];
}

export const useLeaveStore = create<LeaveState>()(
  persist(
    (set, get) => ({
      leaves: initialLeaves,
      submitLeave: (data) => {
        const existing = get().leaves.find((l) => l.employeeId === data.employeeId && l.leaveDate === data.leaveDate && l.status !== 'rejected');
        if (existing) return { success: false, error: 'Leave already requested for this date' };
        const leave: LeaveRequest = { ...data, id: `LV-${Date.now()}`, status: 'pending', submittedAt: new Date().toISOString() };
        set((state) => ({ leaves: [leave, ...state.leaves] }));
        return { success: true };
      },
      approveLeave: (id, remarks) => {
        set((state) => ({ leaves: state.leaves.map((l) => l.id === id ? { ...l, status: 'approved' as const, adminRemarks: remarks } : l) }));
      },
      rejectLeave: (id, remarks) => {
        set((state) => ({ leaves: state.leaves.map((l) => l.id === id ? { ...l, status: 'rejected' as const, adminRemarks: remarks } : l) }));
      },
      getEmployeeLeaves: (employeeId) => get().leaves.filter((l) => l.employeeId === employeeId),
      getPendingLeaves: () => get().leaves.filter((l) => l.status === 'pending'),
    }),
    persistConfig('geoface-leaves')
  )
);

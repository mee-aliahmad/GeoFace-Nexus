import { create } from 'zustand';
import type { LeaveRequest } from '@/types';
import { api } from '@/lib/api';

interface LeaveState {
  leaves: LeaveRequest[];
  loading: boolean;
  error: string | null;
  fetch: () => Promise<void>;
  submitLeave: (data: Omit<LeaveRequest, 'id' | 'status' | 'submittedAt'>) => Promise<{ success: boolean; error?: string }>;
  approveLeave: (id: string, remarks: string) => Promise<{ success: boolean; error?: string }>;
  rejectLeave: (id: string, remarks: string) => Promise<{ success: boolean; error?: string }>;
  getEmployeeLeaves: (employeeId: string) => LeaveRequest[];
  getPendingLeaves: () => LeaveRequest[];
}

async function review(
  id: string,
  status: 'approved' | 'rejected',
  remarks: string,
): Promise<{ success: boolean; error?: string; data?: LeaveRequest }> {
  const result = await api.patch<LeaveRequest>(`/leave/${id}`, { status, adminRemarks: remarks });
  if (!result.success || !result.data) {
    return { success: false, error: result.error ?? `Could not ${status.slice(0, -1)} leave` };
  }
  return { success: true, data: result.data };
}

export const useLeaveStore = create<LeaveState>()((set, get) => ({
  leaves: [],
  loading: false,
  error: null,

  fetch: async () => {
    set({ loading: true, error: null });
    const result = await api.get<LeaveRequest[]>('/leave');
    if (result.success && result.data) set({ leaves: result.data, loading: false });
    else set({ loading: false, error: result.error ?? 'Could not load leave requests' });
  },

  submitLeave: async (data) => {
    // The duplicate-date guard stays client-side for instant feedback; the
    // server remains free to reject as well.
    const clash = get().leaves.find(
      (l) => l.leaveDate === data.leaveDate && l.status !== 'rejected',
    );
    if (clash) return { success: false, error: 'Leave already requested for this date' };

    const result = await api.post<LeaveRequest>('/leave', {
      leaveDate: data.leaveDate,
      leaveType: data.leaveType,
      reason: data.reason,
      shiftId: data.shiftId,
    });
    if (!result.success || !result.data) {
      return { success: false, error: result.error ?? 'Could not submit leave request' };
    }
    const created = result.data;
    set((state) => ({ leaves: [created, ...state.leaves] }));
    return { success: true };
  },

  approveLeave: async (id, remarks) => {
    const outcome = await review(id, 'approved', remarks);
    if (outcome.success && outcome.data) {
      const updated = outcome.data;
      set((state) => ({ leaves: state.leaves.map((l) => (l.id === id ? updated : l)) }));
    }
    return { success: outcome.success, error: outcome.error };
  },

  rejectLeave: async (id, remarks) => {
    const outcome = await review(id, 'rejected', remarks);
    if (outcome.success && outcome.data) {
      const updated = outcome.data;
      set((state) => ({ leaves: state.leaves.map((l) => (l.id === id ? updated : l)) }));
    }
    return { success: outcome.success, error: outcome.error };
  },

  getEmployeeLeaves: (employeeId) => get().leaves.filter((l) => l.employeeId === employeeId),
  getPendingLeaves: () => get().leaves.filter((l) => l.status === 'pending'),
}));

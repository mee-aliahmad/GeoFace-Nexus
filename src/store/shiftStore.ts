import { create } from 'zustand';
import type { Shift } from '@/types';
import { api } from '@/lib/api';
import { useAlertStore } from './alertStore';

interface ShiftState {
  shifts: Shift[];
  loading: boolean;
  error: string | null;
  /** Populates `shifts` from the API. Called by useHydrateStores, so pages keep
   *  reading `shifts` synchronously exactly as they did with mock data. */
  fetch: () => Promise<void>;
  getEmployeeShifts: (employeeId: string) => Shift[];
  getActiveShift: (employeeId: string) => Shift | undefined;
  getShiftById: (id: string) => Shift | undefined;
  addShift: (shift: Shift) => Promise<{ success: boolean; error?: string }>;
  updateShift: (id: string, shift: Partial<Shift>) => Promise<{ success: boolean; error?: string }>;
  /** Cancels rather than deletes: the row is kept so its alerts,
   *  attendance and audit entries survive as evidence. */
  cancelShift: (id: string) => Promise<{ success: boolean; error?: string }>;
}

// No longer persisted: the server is the source of truth, and a cached copy
// would show a stale roster after an admin reassigns a shift.
export const useShiftStore = create<ShiftState>()((set, get) => ({
  shifts: [],
  loading: false,
  error: null,

  fetch: async () => {
    set({ loading: true, error: null });
    const result = await api.get<Shift[]>('/shifts');
    if (result.success && result.data) set({ shifts: result.data, loading: false });
    else set({ loading: false, error: result.error ?? 'Could not load shifts' });
  },

  updateShift: async (id, shift) => {
    const result = await api.patch<Shift>(`/shifts/${id}`, {
      employeeId: shift.employeeId,
      siteId: shift.siteId,
      date: shift.date,
      startTime: shift.startTime,
      endTime: shift.endTime,
      status: shift.status,
      notes: shift.notes,
      alertCount: shift.alertCount,
      alertResponseTime: shift.alertResponseTime,
    });
    if (!result.success || !result.data) {
      // 409 when the new time overlaps another shift for that employee.
      return { success: false, error: result.error ?? 'Could not update shift' };
    }
    const updated = result.data;
    set((state) => ({ shifts: state.shifts.map((s) => (s.id === id ? updated : s)) }));
    // Pending alerts were regenerated server-side.
    void useAlertStore.getState().fetch();
    return { success: true };
  },

  cancelShift: async (id) => {
    const result = await api.post<Shift>(`/shifts/${id}/cancel`);
    if (!result.success || !result.data) {
      return { success: false, error: result.error ?? 'Could not cancel shift' };
    }
    // The shift stays in the list, now marked cancelled — that is the point.
    const updated = result.data;
    set((state) => ({ shifts: state.shifts.map((s) => (s.id === id ? updated : s)) }));
    // Its pending alerts were closed server-side; reflect that here.
    void useAlertStore.getState().fetch();
    return { success: true };
  },

  getEmployeeShifts: (employeeId) => get().shifts.filter((s) => s.employeeId === employeeId),
  getActiveShift: (employeeId) =>
    get().shifts.find((s) => s.employeeId === employeeId && s.status === 'active'),
  getShiftById: (id) => get().shifts.find((s) => s.id === id),

  addShift: async (shift) => {
    const result = await api.post<Shift>('/shifts/assign', {
      employeeId: shift.employeeId,
      siteId: shift.siteId,
      date: shift.date,
      startTime: shift.startTime,
      endTime: shift.endTime,
      status: shift.status,
      notes: shift.notes,
      // These were collected by the assign form and then dropped here, so the
      // server never generated any session alerts.
      alertCount: shift.alertCount,
      alertResponseTime: shift.alertResponseTime,
    });
    if (!result.success || !result.data) {
      return { success: false, error: result.error ?? 'Could not assign shift' };
    }
    const created = result.data;
    set((state) => ({ shifts: [created, ...state.shifts] }));
    // The server just created alerts for this shift; pull them so the alerts
    // screen and the employee app reflect it without a reload.
    void useAlertStore.getState().fetch();
    return { success: true };
  },
}));

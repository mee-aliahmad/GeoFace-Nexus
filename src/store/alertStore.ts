import { create } from 'zustand';
import type { Alert } from '@/types';
import { api } from '@/lib/api';

interface AlertState {
  alerts: Alert[];
  loading: boolean;
  error: string | null;
  fetch: () => Promise<void>;
  getEmployeeAlerts: (employeeId: string) => Alert[];
  getPendingAlerts: (employeeId: string) => Alert[];
  getAlertById: (id: string) => Alert | undefined;
}

export const useAlertStore = create<AlertState>()((set, get) => ({
  alerts: [],
  loading: false,
  error: null,

  fetch: async () => {
    set({ loading: true, error: null });
    const result = await api.get<Alert[]>('/alerts');
    if (result.success && result.data) set({ alerts: result.data, loading: false });
    else set({ loading: false, error: result.error ?? 'Could not load alerts' });
  },

  // Responding lives in the verification store, not here: /alerts/{id}/respond
  // is multipart and needs a live frame + GPS fix, which only the camera flow
  // has. Call fetch() afterwards to pick up the server's verdict.

  getEmployeeAlerts: (employeeId) => get().alerts.filter((a) => a.employeeId === employeeId),
  getPendingAlerts: (employeeId) =>
    get().alerts.filter((a) => a.employeeId === employeeId && a.status === 'pending'),
  getAlertById: (id) => get().alerts.find((a) => a.id === id),
}));

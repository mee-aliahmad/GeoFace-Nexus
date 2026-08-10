import { create } from 'zustand';
import type { Incident } from '@/types';
import { api } from '@/lib/api';

interface IncidentState {
  incidents: Incident[];
  loading: boolean;
  error: string | null;
  fetch: () => Promise<void>;
  submitIncident: (data: Omit<Incident, 'id' | 'status'>) => Promise<{ success: boolean; id?: string; error?: string }>;
  markUnderReview: (id: string, remarks?: string) => Promise<{ success: boolean; error?: string }>;
  markResolved: (id: string, remarks: string) => Promise<{ success: boolean; error?: string }>;
  getEmployeeIncidents: (employeeId: string) => Incident[];
}

export const useIncidentStore = create<IncidentState>()((set, get) => ({
  incidents: [],
  loading: false,
  error: null,

  fetch: async () => {
    set({ loading: true, error: null });
    const result = await api.get<Incident[]>('/incidents');
    if (result.success && result.data) set({ incidents: result.data, loading: false });
    else set({ loading: false, error: result.error ?? 'Could not load incidents' });
  },

  submitIncident: async (data) => {
    const result = await api.post<Incident>('/incidents', {
      title: data.title,
      description: data.description,
      siteId: data.siteId,
      severity: data.severity,
      hasPhoto: data.hasPhoto,
    });
    if (!result.success || !result.data) {
      return { success: false, error: result.error ?? 'Could not submit incident' };
    }
    const created = result.data;
    set((state) => ({ incidents: [created, ...state.incidents] }));
    return { success: true, id: created.id };
  },

  markUnderReview: async (id, remarks) => {
    const result = await api.patch<Incident>(`/incidents/${id}`, {
      status: 'under-review',
      adminRemarks: remarks,
    });
    if (!result.success || !result.data) {
      return { success: false, error: result.error ?? 'Could not update incident' };
    }
    const updated = result.data;
    set((state) => ({ incidents: state.incidents.map((i) => (i.id === id ? updated : i)) }));
    return { success: true };
  },

  markResolved: async (id, remarks) => {
    const result = await api.patch<Incident>(`/incidents/${id}`, {
      status: 'resolved',
      adminRemarks: remarks,
    });
    if (!result.success || !result.data) {
      return { success: false, error: result.error ?? 'Could not resolve incident' };
    }
    const updated = result.data;
    set((state) => ({ incidents: state.incidents.map((i) => (i.id === id ? updated : i)) }));
    return { success: true };
  },

  getEmployeeIncidents: (employeeId) =>
    get().incidents.filter((i) => i.employeeId === employeeId),
}));

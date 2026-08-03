import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { persistConfig } from './persistConfig';
import type { Incident } from '@/types';
import { incidents as initialIncidents } from '@/data/incidents';

interface IncidentState {
  incidents: Incident[];
  submitIncident: (data: Omit<Incident, 'id' | 'status'>) => { success: boolean; id: string };
  markUnderReview: (id: string, remarks?: string) => void;
  markResolved: (id: string, remarks: string) => void;
  getEmployeeIncidents: (employeeId: string) => Incident[];
}

export const useIncidentStore = create<IncidentState>()(
  persist(
    (set, get) => ({
      incidents: initialIncidents,
      submitIncident: (data) => {
        const id = `INC-${1000 + get().incidents.length + 1}`;
        const incident: Incident = { ...data, id, status: 'submitted' };
        set((state) => ({ incidents: [incident, ...state.incidents] }));
        return { success: true, id };
      },
      markUnderReview: (id, remarks) => {
        set((state) => ({ incidents: state.incidents.map((i) => i.id === id ? { ...i, status: 'under-review' as const, adminRemarks: remarks || i.adminRemarks } : i) }));
      },
      markResolved: (id, remarks) => {
        set((state) => ({ incidents: state.incidents.map((i) => i.id === id ? { ...i, status: 'resolved' as const, adminRemarks: remarks } : i) }));
      },
      getEmployeeIncidents: (employeeId) => get().incidents.filter((i) => i.employeeId === employeeId),
    }),
    persistConfig('geoface-incidents')
  )
);

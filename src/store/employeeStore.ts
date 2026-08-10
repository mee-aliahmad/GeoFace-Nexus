import { create } from 'zustand';
import type { Employee } from '@/types';
import { api } from '@/lib/api';

export interface EmployeeInput {
  employeeCode: string;
  name: string;
  email: string;
  phone?: string;
  designation?: string;
  department?: string;
  password?: string;
  status: 'active' | 'inactive';
  assignedSiteId?: string;
}

interface EmployeeState {
  employees: Employee[];
  loading: boolean;
  error: string | null;
  fetch: () => Promise<void>;
  create: (input: EmployeeInput) => Promise<{ success: boolean; error?: string }>;
  update: (id: string, input: Partial<EmployeeInput>) => Promise<{ success: boolean; error?: string }>;
  getById: (id: string) => Employee | undefined;
  getBySite: (siteId: string) => Employee[];
}

/** New in the API migration: admin screens previously imported the mock array
 *  from @/data/employees directly. */
export const useEmployeeStore = create<EmployeeState>()((set, get) => ({
  employees: [],
  loading: false,
  error: null,

  fetch: async () => {
    set({ loading: true, error: null });
    const result = await api.get<Employee[]>('/employees');
    if (result.success && result.data) set({ employees: result.data, loading: false });
    else set({ loading: false, error: result.error ?? 'Could not load employees' });
  },

  create: async (input) => {
    const result = await api.post<Employee>('/employees', input);
    if (!result.success || !result.data) {
      return { success: false, error: result.error ?? 'Could not create employee' };
    }
    const created = result.data;
    set((state) => ({ employees: [...state.employees, created] }));
    return { success: true };
  },

  update: async (id, input) => {
    const result = await api.patch<Employee>(`/employees/${id}`, input);
    if (!result.success || !result.data) {
      return { success: false, error: result.error ?? 'Could not update employee' };
    }
    const updated = result.data;
    set((state) => ({ employees: state.employees.map((e) => (e.id === id ? updated : e)) }));
    return { success: true };
  },

  getById: (id) => get().employees.find((e) => e.id === id),
  getBySite: (siteId) => get().employees.filter((e) => e.assignedSiteId === siteId),
}));

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { persistConfig } from './persistConfig';
import type { Shift } from '@/types';
import { shifts as initialShifts } from '@/data/shifts';

interface ShiftState {
  shifts: Shift[];
  getEmployeeShifts: (employeeId: string) => Shift[];
  getActiveShift: (employeeId: string) => Shift | undefined;
  getShiftById: (id: string) => Shift | undefined;
  addShift: (shift: Shift) => void;
}

export const useShiftStore = create<ShiftState>()(
  persist(
    (set, get) => ({
      shifts: initialShifts,
      getEmployeeShifts: (employeeId) => get().shifts.filter((s) => s.employeeId === employeeId),
      getActiveShift: (employeeId) => get().shifts.find((s) => s.employeeId === employeeId && s.status === 'active'),
      getShiftById: (id) => get().shifts.find((s) => s.id === id),
      addShift: (shift) => set((state) => ({ shifts: [shift, ...state.shifts] })),
    }),
    persistConfig('geoface-shifts')
  )
);

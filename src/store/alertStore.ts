import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { persistConfig } from './persistConfig';
import type { Alert } from '@/types';
import { alerts as initialAlerts } from '@/data/alerts';

interface AlertState {
  alerts: Alert[];
  verifyAlert: (id: string) => { success: boolean; error?: string };
  markMissed: (id: string) => void;
  getEmployeeAlerts: (employeeId: string) => Alert[];
  getPendingAlerts: (employeeId: string) => Alert[];
  getAlertById: (id: string) => Alert | undefined;
}

export const useAlertStore = create<AlertState>()(
  persist(
    (set, get) => ({
      alerts: initialAlerts,
      verifyAlert: (id) => {
        const alert = get().alerts.find((a) => a.id === id);
        if (!alert) return { success: false, error: 'Alert not found' };
        if (alert.status === 'verified') return { success: false, error: 'Already verified' };
        const now = new Date();
        set((state) => ({
          alerts: state.alerts.map((a) =>
            a.id === id ? { ...a, status: 'verified' as const, responseTime: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`, locationVerified: true, faceVerified: true, livenessVerified: true } : a
          ),
        }));
        return { success: true };
      },
      markMissed: (id) => {
        set((state) => ({ alerts: state.alerts.map((a) => a.id === id ? { ...a, status: 'missed' as const } : a) }));
      },
      getEmployeeAlerts: (employeeId) => get().alerts.filter((a) => a.employeeId === employeeId),
      getPendingAlerts: (employeeId) => get().alerts.filter((a) => a.employeeId === employeeId && a.status === 'pending'),
      getAlertById: (id) => get().alerts.find((a) => a.id === id),
    }),
    persistConfig('geoface-alerts')
  )
);

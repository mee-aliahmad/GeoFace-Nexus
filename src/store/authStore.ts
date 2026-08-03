import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { persistConfig } from './persistConfig';
import type { User, UserRole } from '@/types';
import { MOCK_CREDENTIALS } from '@/constants';

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  role: UserRole | null;
  login: (credentials: { id?: string; email?: string; password: string }) => { success: boolean; error?: string };
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      role: null,
      login: (credentials) => {
        // Employee login
        if (credentials.id && credentials.id === MOCK_CREDENTIALS.employee.id && credentials.password === MOCK_CREDENTIALS.employee.password) {
          const user: User = { id: 'EMP001', name: 'Ali Rahman', email: 'ali.rahman@geofacenexus.com', role: 'employee', designation: 'Security Guard', department: 'Security Operations' };
          set({ user, isAuthenticated: true, role: 'employee' });
          return { success: true };
        }
        // Admin login
        if (credentials.email && credentials.email === MOCK_CREDENTIALS.admin.email && credentials.password === MOCK_CREDENTIALS.admin.password) {
          const user: User = { id: 'ADMIN001', name: 'System Admin', email: 'admin@geofacenexus.com', role: 'admin' };
          set({ user, isAuthenticated: true, role: 'admin' });
          return { success: true };
        }
        return { success: false, error: 'Invalid credentials. Please try again.' };
      },
      logout: () => {
        set({ user: null, isAuthenticated: false, role: null });
      },
    }),
    persistConfig('geoface-auth')
  )
);

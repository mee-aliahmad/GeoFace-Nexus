import { create } from 'zustand';
import type { User, UserRole } from '@/types';
import { api, setToken, getToken } from '@/lib/api';

interface LoginResponse {
  accessToken: string;
  tokenType: string;
  user: User;
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  role: UserRole | null;
  /** Async now that it hits the API — callers must await. */
  login: (credentials: { id?: string; email?: string; password: string }) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  /** Establish the session from the stored token. Called on app start. */
  restore: () => Promise<void>;
}

/**
 * NOT persisted, deliberately.
 *
 * The JWT in localStorage is the single source of truth for who you are, and
 * `role` is derived from it via /auth/me on every load. Persisting the identity
 * as well created a second, independent copy that could drift from the token —
 * logging in as the other role in another tab replaced the shared token while
 * this tab kept its old in-memory role. The UI then rendered admin screens
 * while every request carried an employee token, producing a "Requires admin
 * role" 403 on an apparently-admin session.
 *
 * The session still survives a reload: the token persists, and restore()
 * rebuilds user/role from it.
 */
export const useAuthStore = create<AuthState>()((set) => ({
  user: null,
  isAuthenticated: false,
  role: null,

  login: async (credentials) => {
    // Admins sign in with email, employees with their employee code — the two
    // login screens send different fields.
    const body = credentials.email
      ? { email: credentials.email, password: credentials.password }
      : { employeeCode: credentials.id, password: credentials.password };

    const result = await api.post<LoginResponse>('/auth/login', body);
    if (!result.success || !result.data) {
      return { success: false, error: result.error ?? 'Invalid credentials' };
    }

    setToken(result.data.accessToken);
    set({ user: result.data.user, isAuthenticated: true, role: result.data.user.role });
    return { success: true };
  },

  logout: () => {
    setToken(null);
    set({ user: null, isAuthenticated: false, role: null });
  },

  restore: async () => {
    if (!getToken()) {
      set({ user: null, isAuthenticated: false, role: null });
      return;
    }
    // Ask the server who this token belongs to, rather than trusting anything
    // cached. Also catches an expired token or an account deactivated since
    // the last visit.
    const result = await api.get<User>('/auth/me');
    if (result.success && result.data) {
      set({ user: result.data, isAuthenticated: true, role: result.data.role });
    } else {
      setToken(null);
      set({ user: null, isAuthenticated: false, role: null });
    }
  },
}));

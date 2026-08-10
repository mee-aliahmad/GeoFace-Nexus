import { create } from 'zustand';
import type { Site } from '@/types';
import { api } from '@/lib/api';

export interface SiteInput {
  name: string;
  address?: string;
  latitude: number;
  longitude: number;
  radius?: number;
  status: 'active' | 'inactive';
  supervisorId?: string;
}

interface SiteState {
  sites: Site[];
  loading: boolean;
  error: string | null;
  fetch: () => Promise<void>;
  create: (input: SiteInput) => Promise<{ success: boolean; error?: string }>;
  update: (id: string, input: Partial<SiteInput>) => Promise<{ success: boolean; error?: string }>;
  remove: (id: string) => Promise<{ success: boolean; error?: string }>;
  getById: (id: string) => Site | undefined;
}

/** New in the API migration: admin screens previously imported the mock array
 *  from @/data/sites directly. */
export const useSiteStore = create<SiteState>()((set, get) => ({
  sites: [],
  loading: false,
  error: null,

  fetch: async () => {
    set({ loading: true, error: null });
    const result = await api.get<Site[]>('/sites');
    if (result.success && result.data) set({ sites: result.data, loading: false });
    else set({ loading: false, error: result.error ?? 'Could not load sites' });
  },

  create: async (input) => {
    const result = await api.post<Site>('/sites', input);
    if (!result.success || !result.data) {
      return { success: false, error: result.error ?? 'Could not create site' };
    }
    const created = result.data;
    set((state) => ({ sites: [...state.sites, created] }));
    return { success: true };
  },

  update: async (id, input) => {
    const result = await api.patch<Site>(`/sites/${id}`, input);
    if (!result.success || !result.data) {
      return { success: false, error: result.error ?? 'Could not update site' };
    }
    const updated = result.data;
    set((state) => ({ sites: state.sites.map((s) => (s.id === id ? updated : s)) }));
    return { success: true };
  },

  remove: async (id) => {
    const result = await api.delete(`/sites/${id}`);
    if (!result.success) {
      // The API returns 409 when shifts still reference the site.
      return { success: false, error: result.error ?? 'Could not delete site' };
    }
    set((state) => ({ sites: state.sites.filter((s) => s.id !== id) }));
    return { success: true };
  },

  getById: (id) => get().sites.find((s) => s.id === id),
}));

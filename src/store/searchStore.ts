import { create } from 'zustand';
import type { SearchResult } from '@/types';
import { useEmployeeStore } from './employeeStore';
import { useSiteStore } from './siteStore';
import { useShiftStore } from './shiftStore';

interface SearchState {
  query: string;
  results: SearchResult[];
  isOpen: boolean;
  search: (query: string) => void;
  open: () => void;
  close: () => void;
  clear: () => void;
}

/**
 * Stays client-side. It searches whatever the other stores have already
 * fetched, so the palette responds on every keystroke instead of issuing a
 * request per character. Reads their state directly rather than @/data.
 */
export const useSearchStore = create<SearchState>()((set) => ({
  query: '',
  results: [],
  isOpen: false,

  search: (query) => {
    if (!query.trim()) {
      set({ query, results: [] });
      return;
    }
    const q = query.toLowerCase();
    const { employees } = useEmployeeStore.getState();
    const { sites } = useSiteStore.getState();
    const { shifts } = useShiftStore.getState();

    const empResults: SearchResult[] = employees
      .filter((e) => e.name.toLowerCase().includes(q) || e.id.toLowerCase().includes(q))
      .map((e) => ({
        id: e.id,
        type: 'employee' as const,
        title: e.name,
        subtitle: e.designation ?? '',
        route: `/admin/employees/${e.id}`,
      }));

    const siteResults: SearchResult[] = sites
      .filter(
        (s) => s.name.toLowerCase().includes(q) || (s.address ?? '').toLowerCase().includes(q),
      )
      .map((s) => ({
        id: s.id,
        type: 'site' as const,
        title: s.name,
        subtitle: s.address,
        route: `/admin/sites/${s.id}`,
      }));

    const shiftResults: SearchResult[] = shifts
      .filter(
        (s) =>
          (s.employeeName ?? '').toLowerCase().includes(q) ||
          (s.siteName ?? '').toLowerCase().includes(q),
      )
      .slice(0, 5)
      .map((s) => ({
        id: s.id,
        type: 'shift' as const,
        title: `${s.employeeName} - ${s.siteName}`,
        subtitle: `${s.date} - ${s.startTime}-${s.endTime}`,
        route: '/admin/shifts',
      }));

    set({ query, results: [...empResults, ...siteResults, ...shiftResults] });
  },

  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false, query: '', results: [] }),
  clear: () => set({ query: '', results: [] }),
}));

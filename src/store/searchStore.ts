import { create } from 'zustand';
import type { SearchResult } from '@/types';
import { employees } from '@/data/employees';
import { sites } from '@/data/sites';
import { shifts } from '@/data/shifts';

interface SearchState {
  query: string;
  results: SearchResult[];
  isOpen: boolean;
  search: (query: string) => void;
  open: () => void;
  close: () => void;
  clear: () => void;
}

export const useSearchStore = create<SearchState>()((set) => ({
  query: '',
  results: [],
  isOpen: false,
  search: (query) => {
    if (!query.trim()) { set({ query, results: [] }); return; }
    const q = query.toLowerCase();
    const empResults: SearchResult[] = employees
      .filter((e) => e.name.toLowerCase().includes(q) || e.id.toLowerCase().includes(q))
      .map((e) => ({ id: e.id, type: 'employee' as const, title: e.name, subtitle: `${e.id} · ${e.designation}`, route: `/admin/employees/${e.id}` }));
    const siteResults: SearchResult[] = sites
      .filter((s) => s.name.toLowerCase().includes(q) || s.address.toLowerCase().includes(q))
      .map((s) => ({ id: s.id, type: 'site' as const, title: s.name, subtitle: s.address, route: `/admin/sites/${s.id}` }));
    const shiftResults: SearchResult[] = shifts
      .filter((s) => s.employeeName.toLowerCase().includes(q) || s.siteName.toLowerCase().includes(q))
      .slice(0, 5)
      .map((s) => ({ id: s.id, type: 'shift' as const, title: `${s.employeeName} — ${s.siteName}`, subtitle: `${s.date} · ${s.startTime}–${s.endTime}`, route: `/admin/shifts` }));
    set({ query, results: [...empResults, ...siteResults, ...shiftResults] });
  },
  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false, query: '', results: [] }),
  clear: () => set({ query: '', results: [] }),
}));

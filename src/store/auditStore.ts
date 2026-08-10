import { create } from 'zustand';
import type { AuditLogEntry } from '@/types';
import type { AuditActionType } from '@/constants/enums';
import { api } from '@/lib/api';

interface AuditState {
  entries: AuditLogEntry[];
  loading: boolean;
  error: string | null;
  fetch: () => Promise<void>;
  getByAction: (action: AuditActionType) => AuditLogEntry[];
  getByDateRange: (from: string, to: string) => AuditLogEntry[];
  getRecent: (count: number) => AuditLogEntry[];
}

/**
 * Read-only by design. Doc section 9 requires a tamper-evident, server-side
 * trail, so entries are written by the API routes in the same transaction as
 * the change they describe. The old client-side log() is gone: an audit log the
 * client can write is one an attacker can forge, and it would have duplicated
 * every entry the server already records.
 */
export const useAuditStore = create<AuditState>()((set, get) => ({
  entries: [],
  loading: false,
  error: null,

  fetch: async () => {
    set({ loading: true, error: null });
    const result = await api.get<AuditLogEntry[]>('/audit-log');
    if (result.success && result.data) set({ entries: result.data, loading: false });
    else set({ loading: false, error: result.error ?? 'Could not load the audit log' });
  },

  getByAction: (action) => get().entries.filter((e) => e.action === action),
  getByDateRange: (from, to) =>
    get().entries.filter((e) => e.timestamp >= from && e.timestamp <= to),
  getRecent: (count) => get().entries.slice(0, count),
}));

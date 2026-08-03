import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { persistConfig } from './persistConfig';
import type { AuditLogEntry } from '@/types';
import type { AuditActionType } from '@/constants/enums';
import { auditLogEntries as initialEntries } from '@/data/auditLog';

interface AuditState {
  entries: AuditLogEntry[];
  log: (action: AuditActionType, actor: string, targetEntity: string, targetEntityType: string, details: string) => void;
  getByAction: (action: AuditActionType) => AuditLogEntry[];
  getByDateRange: (from: string, to: string) => AuditLogEntry[];
  getRecent: (count: number) => AuditLogEntry[];
}

export const useAuditStore = create<AuditState>()(
  persist(
    (set, get) => ({
      entries: initialEntries,
      log: (action, actor, targetEntity, targetEntityType, details) => {
        const entry: AuditLogEntry = { id: `AUD-${Date.now()}`, action, actor, actorRole: 'admin', targetEntity, targetEntityType, details, timestamp: new Date().toISOString() };
        set((s) => ({ entries: [entry, ...s.entries] }));
      },
      getByAction: (action) => get().entries.filter((e) => e.action === action),
      getByDateRange: (from, to) => get().entries.filter((e) => e.timestamp >= from && e.timestamp <= to),
      getRecent: (count) => get().entries.slice(0, count),
    }),
    persistConfig('geoface-audit')
  )
);

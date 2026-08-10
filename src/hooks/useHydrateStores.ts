import { useEffect, useState } from 'react';
import { useAuthStore } from '@/store/authStore';
import { useShiftStore } from '@/store/shiftStore';
import { useLeaveStore } from '@/store/leaveStore';
import { useAttendanceStore } from '@/store/attendanceStore';
import { useAlertStore } from '@/store/alertStore';
import { useIncidentStore } from '@/store/incidentStore';
import { useNotificationStore } from '@/store/notificationStore';
import { useEmployeeStore } from '@/store/employeeStore';
import { useSiteStore } from '@/store/siteStore';
import { useAuditStore } from '@/store/auditStore';

/**
 * Loads the API-backed stores once, after authentication.
 *
 * Returns `false` until the first load settles, and the layouts hold a loading
 * screen until then. That matters: with mock data the arrays were populated at
 * module load, so ~30 pages were written assuming their data is already there
 * (`employees.find(...) || employees[0]`). Rendering them against empty arrays
 * throws. Hydrating first preserves the contract those pages were written
 * against instead of requiring an undefined-check on every field.
 *
 * Called from both layouts, which every authenticated route renders inside.
 */
export function useHydrateStores(): boolean {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const role = useAuthStore((s) => s.role);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) {
      setReady(false);
      return;
    }
    let cancelled = false;

    const jobs = [
      useShiftStore.getState().fetch(),
      useLeaveStore.getState().fetch(),
      useAttendanceStore.getState().fetch(),
      useAlertStore.getState().fetch(),
      useIncidentStore.getState().fetch(),
      useNotificationStore.getState().fetch(),
      useSiteStore.getState().fetch(),
      useEmployeeStore.getState().fetch(),
    ];
    // Admin-only: /audit-log is 403 for employees, so requesting it would only
    // log a pointless failure.
    if (role === 'admin') jobs.push(useAuditStore.getState().fetch());

    // allSettled, not all: one failing endpoint records its own error and
    // degrades a single screen rather than leaving the app stuck loading.
    Promise.allSettled(jobs).then(() => {
      if (!cancelled) setReady(true);
    });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, role]);

  return ready;
}

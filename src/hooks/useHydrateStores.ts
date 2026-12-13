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

/** How often the employee app re-checks for a session alert coming due.
 *  Response windows are minutes long, so this has to be well inside one. */
const ALERT_POLL_MS = 30_000;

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

  // Session alerts appear on the server's clock, not in response to anything
  // the employee does, and they expire in minutes. Without polling, one would
  // sit unseen until the next navigation and be missed through no fault of
  // theirs. Only these two endpoints — the rest change when the user acts.
  useEffect(() => {
    if (!isAuthenticated || role !== 'employee') return;

    const poll = () => {
      // Skipped while the tab is hidden: a backgrounded phone browser does not
      // need the traffic, and the visibility listener catches up on return.
      if (document.visibilityState !== 'visible') return;
      void useAlertStore.getState().fetch();
      void useNotificationStore.getState().fetch();
    };

    const timer = setInterval(poll, ALERT_POLL_MS);
    document.addEventListener('visibilitychange', poll);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [isAuthenticated, role]);

  return ready;
}

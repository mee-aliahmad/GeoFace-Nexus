import { useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import { useShiftStore } from '@/store/shiftStore';
import { useAttendanceStore } from '@/store/attendanceStore';
import { VerificationFlow } from '@/features/verification';

export default function VerificationPage() {
  const navigate = useNavigate();
  const location = useLocation();
  // One flow serves both marks; the route decides which.
  const isCheckOut = location.pathname.startsWith('/check-out');
  const { user } = useAuthStore();
  const getActiveShift = useShiftStore((s) => s.getActiveShift);
  const refreshAttendance = useAttendanceStore((s) => s.fetch);
  const employeeId = user?.id || 'EMP001';
  const activeShift = getActiveShift(employeeId);
  const openRecord = useAttendanceStore((s) => s.getTodayRecord)(employeeId);
  const checkedIn = useAttendanceStore((s) => s.isCheckedIn)(employeeId);

  // Checking OUT must survive the shift ending. A shift stops being active on
  // the clock, but an open check-in does not, and refusing here left anyone who
  // forgot to check out permanently checked in with no way to close the day.
  const context = activeShift
    ? { shiftId: activeShift.id, siteId: activeShift.siteId, siteName: activeShift.siteName }
    : isCheckOut && checkedIn && openRecord
      ? { shiftId: openRecord.shiftId ?? '', siteId: openRecord.siteId,
          siteName: openRecord.siteName ?? '' }
      : null;

  if (!context) { navigate('/dashboard'); return null; }

  const handleComplete = async (success: boolean) => {
    if (!success) {
      navigate('/dashboard', { replace: true });
      return;
    }
    // VerificationFlow has already posted to /check-in; the server owns the
    // record. Re-fetch so the next screen reflects it rather than writing a
    // second, unverified copy client-side.
    //
    // Awaited, not fired and forgotten: the check-out screen reads the record
    // to show "Checked in at HH:MM", and navigating first made it render
    // "--:--" until the fetch landed.
    await refreshAttendance();
    // A finished check-in leads to the check-out screen, which is the only
    // thing left to do in this shift. Check-out itself ends the loop, so that
    // one goes home.
    navigate(isCheckOut ? '/dashboard' : '/check-out', { replace: true });
  };

  return <VerificationFlow type={isCheckOut ? "check-out" : "check-in"} employeeId={employeeId} shiftId={context.shiftId} siteId={context.siteId} siteName={context.siteName} onComplete={handleComplete} onBack={() => navigate(isCheckOut ? '/check-out' : '/check-in')} />;
}

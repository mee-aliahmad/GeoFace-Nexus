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

  if (!activeShift) { navigate('/dashboard'); return null; }

  const handleComplete = (success: boolean) => {
    // VerificationFlow has already posted to /check-in; the server owns the
    // record. Re-fetch so the dashboard reflects it rather than writing a
    // second, unverified copy client-side.
    if (success) void refreshAttendance();
    navigate('/dashboard', { replace: true });
  };

  return <VerificationFlow type={isCheckOut ? "check-out" : "check-in"} employeeId={employeeId} shiftId={activeShift.id} siteId={activeShift.siteId} siteName={activeShift.siteName} onComplete={handleComplete} onBack={() => navigate(isCheckOut ? '/check-out' : '/check-in')} />;
}

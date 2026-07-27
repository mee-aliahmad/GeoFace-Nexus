import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import { useShiftStore } from '@/store/shiftStore';
import { useAttendanceStore } from '@/store/attendanceStore';
import { VerificationFlow } from '@/features/verification';

export default function VerificationPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const getActiveShift = useShiftStore((s) => s.getActiveShift);
  const checkIn = useAttendanceStore((s) => s.checkIn);
  const employeeId = user?.id || 'EMP001';
  const activeShift = getActiveShift(employeeId);

  if (!activeShift) { navigate('/dashboard'); return null; }

  const handleComplete = (success: boolean) => {
    if (success) {
      checkIn(activeShift.id, employeeId, user?.name || '', activeShift.siteId, activeShift.siteName);
    }
    navigate('/dashboard', { replace: true });
  };

  return <VerificationFlow type="check-in" employeeId={employeeId} shiftId={activeShift.id} siteId={activeShift.siteId} siteName={activeShift.siteName} onComplete={handleComplete} onBack={() => navigate('/check-in')} />;
}

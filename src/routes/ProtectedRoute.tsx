import { Navigate } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import type { UserRole } from '@/types';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRole: UserRole;
  /** Set on the photo setup route itself, so it does not redirect to itself. */
  allowUnenrolled?: boolean;
}

export function ProtectedRoute({ children, requiredRole, allowUnenrolled }: ProtectedRouteProps) {
  const { isAuthenticated, role, user } = useAuthStore();

  if (!isAuthenticated || !role) {
    return <Navigate to={requiredRole === 'admin' ? '/admin/login' : '/login'} replace />;
  }

  if (role !== requiredRole) {
    return <Navigate to={role === 'admin' ? '/admin/dashboard' : '/dashboard'} replace />;
  }

  // A new hire has no face template, so nothing they do in the app would work:
  // every check-in would fail on "No enrolled face template". Enforced on the
  // route rather than only as a redirect out of the permission screen, so
  // typing a URL cannot skip it. `faceEnrolled` comes from the server.
  if (role === 'employee' && user && !user.faceEnrolled && !allowUnenrolled) {
    return <Navigate to="/setup-photo" replace />;
  }

  return <>{children}</>;
}

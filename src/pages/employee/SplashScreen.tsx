import { Shield } from 'lucide-react';
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';

export default function SplashScreen() {
  const navigate = useNavigate();
  const { isAuthenticated, role } = useAuthStore();

  useEffect(() => {
    const timer = setTimeout(() => {
      // Route by role. Previously anyone who was not an authenticated employee
      // fell through to the employee login, which stranded signed-in admins on
      // the wrong side of the app.
      if (isAuthenticated && role === 'admin') {
        navigate('/admin/dashboard', { replace: true });
      } else if (isAuthenticated && role === 'employee') {
        navigate('/dashboard', { replace: true });
      } else {
        navigate('/login', { replace: true });
      }
    }, 2500);
    return () => clearTimeout(timer);
  }, [navigate, isAuthenticated, role]);

  return (
    <div className="min-h-screen bg-background flex justify-center">
      <div className="w-full max-w-[430px] relative">
        <div className="h-screen w-full bg-gradient-to-br from-primary via-primary/95 to-primary/80 flex flex-col items-center justify-center px-6">
          <div className="flex flex-col items-center gap-8 animate-fade-in">
            <div className="relative">
              <div className="absolute inset-0 bg-white/20 rounded-full blur-2xl animate-pulse" />
              <div className="relative bg-white/10 backdrop-blur-sm p-8 rounded-3xl border border-white/20">
                <Shield className="w-24 h-24 text-white" strokeWidth={1.5} />
              </div>
            </div>

            <div className="text-center space-y-2">
              <h1 className="text-4xl font-bold text-white tracking-tight">GeoFace Nexus</h1>
              <p className="text-white/80 text-lg font-medium">Geo-verified workforce attendance</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

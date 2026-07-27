import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Home, Clock, Bell, AlertCircle, User } from 'lucide-react';

const navItems = [
  { path: '/dashboard', icon: Home, label: 'Home' },
  { path: '/shifts', icon: Clock, label: 'Shifts' },
  { path: '/alerts', icon: Bell, label: 'Alerts' },
  { path: '/incidents', icon: AlertCircle, label: 'Incidents' },
  { path: '/profile', icon: User, label: 'Profile' },
];

export function EmployeeLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const hideNav = ['/login', '/check-in/verify', '/check-in/result'].some((p) => location.pathname.startsWith(p)) || location.pathname.match(/\/alerts\/.*\/verify/);

  return (
    <div className="min-h-screen bg-background flex justify-center">
      <div className="w-full max-w-[430px] relative flex flex-col min-h-screen">
        <main className="flex-1">
          <Outlet />
        </main>
        {!hideNav && (
          <nav className="sticky bottom-0 bg-card border-t border-border px-2 pb-safe z-40">
            <div className="flex items-center justify-around">
              {navItems.map(({ path, icon: Icon, label }) => {
                const active = location.pathname === path || location.pathname.startsWith(path + '/');
                return (
                  <button key={path} onClick={() => navigate(path)} className={`flex flex-col items-center gap-1 py-3 px-3 min-w-[64px] transition-colors ${active ? 'text-primary' : 'text-muted-foreground'}`}>
                    <Icon className="w-5 h-5" strokeWidth={active ? 2.5 : 2} />
                    <span className={`text-[10px] ${active ? 'font-semibold' : ''}`}>{label}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        )}
      </div>
    </div>
  );
}

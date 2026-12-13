import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Home, Clock, Bell, AlertCircle, User } from 'lucide-react';
import { useHydrateStores } from '@/hooks/useHydrateStores';
import { LoadingScreen } from '@/components/LoadingScreen';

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
  const hydrated = useHydrateStores();
  // Full-screen flows with no way back until they finish. `/check-out/verify`
  // and `/setup-photo` were missing, so the camera screens kept a bottom nav
  // that check-in's equivalent hides — and on enrolment it offered a way out of
  // a screen the route guard immediately bounces you back to.
  const fullScreen = ['/login', '/setup-photo', '/check-in/verify', '/check-out/verify'];
  const hideNav = fullScreen.some((p) => location.pathname.startsWith(p))
    || /\/alerts\/.*\/verify/.test(location.pathname);

  // Hold until the stores have loaded — see useHydrateStores.
  if (!hydrated) return <LoadingScreen message="Loading your shifts..." />;

  return (
    <div className="min-h-screen bg-background flex justify-center">
      <div className="w-full max-w-[430px] relative flex flex-col min-h-screen">
        {/* flex column with min-h-0 so a page can claim the space between the
            header and the nav with `flex-1` instead of guessing at 100vh.
            A page sized h-screen here made the document taller than the
            viewport by exactly the nav's height, which left a fixed footer
            button floating in a gap and scrolling with the page. */}
        <main className="flex-1 flex flex-col min-h-0">
          <Outlet />
        </main>
        {/* z-[900] on the nav: above Leaflet's map panes (400) so the map can
            never paint over it, below Leaflet's popup layer (1000). */}
        {!hideNav && (
          <nav className="sticky bottom-0 bg-card border-t border-border px-2 pb-safe z-[900]">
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

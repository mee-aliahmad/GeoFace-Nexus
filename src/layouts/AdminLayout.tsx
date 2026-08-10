import { Outlet, useLocation, useNavigate, Link } from 'react-router-dom';
import {
  LayoutDashboard, Users, MapPin, Clock, ClipboardList,
  Bell, Calendar, FileWarning, BarChart3, BellRing,
  Settings, LogOut, Shield, Search, ScrollText
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useNotificationStore } from '@/store/notificationStore';
import { useSearchStore } from '@/store/searchStore';
import { GlobalSearch } from '@/components/GlobalSearch';
import { useHydrateStores } from '@/hooks/useHydrateStores';
import { LoadingScreen } from '@/components/LoadingScreen';

const sidebarItems = [
  { path: '/admin/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { path: '/admin/employees', icon: Users, label: 'Employees' },
  { path: '/admin/sites', icon: MapPin, label: 'Sites & Geofences' },
  { path: '/admin/shifts', icon: Clock, label: 'Shifts' },
  { path: '/admin/attendance', icon: ClipboardList, label: 'Attendance' },
  { path: '/admin/alerts', icon: Bell, label: 'Session Alerts' },
  { path: '/admin/leaves', icon: Calendar, label: 'Leave Requests' },
  { path: '/admin/incidents', icon: FileWarning, label: 'Incident Reports' },
  { path: '/admin/reports', icon: BarChart3, label: 'Reports' },
  { path: '/admin/audit-log', icon: ScrollText, label: 'Audit Log' },
  { path: '/admin/notifications', icon: BellRing, label: 'Notifications' },
  { path: '/admin/settings', icon: Settings, label: 'Settings' },
];

export function AdminLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const hydrated = useHydrateStores();
  const unreadCount = useNotificationStore((s) => s.getUnreadCount());
  const openSearch = useSearchStore((s) => s.open);

  const handleLogout = () => { logout(); navigate('/admin/login'); };

  const getTitle = () => {
    const item = sidebarItems.find((i) => location.pathname.startsWith(i.path));
    return item?.label || 'Dashboard';
  };

  // Hold until the stores have loaded — see useHydrateStores. Placed after every
  // hook above so the hook order stays stable across renders.
  if (!hydrated) return <LoadingScreen message="Loading dashboard..." />;

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <aside className="fixed left-0 top-0 h-screen w-64 bg-[#1E3A8A] flex flex-col z-40">
        {/* Logo */}
        <div className="px-6 py-5 border-b border-white/10">
          <Link to="/admin/dashboard" className="flex items-center gap-3">
            <div className="w-9 h-9 bg-white/20 rounded-lg flex items-center justify-center">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-white font-bold text-base leading-tight">GeoFace</p>
              <p className="text-blue-200 text-xs">Nexus Admin</p>
            </div>
          </Link>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 overflow-y-auto space-y-1">
          {sidebarItems.map(({ path, icon: Icon, label }) => {
            const active = location.pathname === path || (path !== '/admin/dashboard' && location.pathname.startsWith(path + '/'));
            return (
              <button
                key={path}
                onClick={() => navigate(path)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-white/20 text-white'
                    : 'text-blue-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-5 h-5" />
                {label}
              </button>
            );
          })}
        </nav>

        {/* Logout */}
        <div className="px-3 py-4 border-t border-white/10">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-blue-200 hover:bg-white/10 hover:text-white transition-colors"
          >
            <LogOut className="w-5 h-5" />
            Logout
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 ml-64">
        {/* Header */}
        <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-6 sticky top-0 z-20">
          <h2 className="text-lg font-semibold text-gray-900">{getTitle()}</h2>
          <div className="flex items-center gap-4">
            <button onClick={openSearch} className="flex items-center gap-2 px-3 py-1.5 bg-gray-100 rounded-lg text-sm text-gray-500 hover:bg-gray-200 transition-colors">
              <Search className="w-4 h-4" /><span>Search...</span><kbd className="ml-2 text-[10px] bg-gray-200 px-1.5 py-0.5 rounded">⌘K</kbd>
            </button>
            <button className="relative p-2 hover:bg-gray-100 rounded-lg">
              <Bell className="w-5 h-5 text-gray-600" />
              {unreadCount > 0 && <span className="absolute -top-0.5 -right-0.5 w-4.5 h-4.5 bg-danger text-white text-[10px] rounded-full flex items-center justify-center font-semibold">{unreadCount > 9 ? '9+' : unreadCount}</span>}
            </button>
            <div className="flex items-center gap-2.5 pl-3 border-l border-gray-200">
              <div className="w-8 h-8 rounded-full bg-[#1E3A8A]/10 flex items-center justify-center text-[#1E3A8A] text-xs font-semibold">{user?.name?.[0] || 'A'}</div>
              <div><p className="text-sm font-medium text-gray-900">{user?.name || 'Admin'}</p><p className="text-[10px] text-gray-500">System Admin</p></div>
            </div>
          </div>
        </header>
        {/* Content */}
        <main className="p-6">
          <Outlet />
        </main>
      </div>
      <GlobalSearch />
    </div>
  );
}

import { useState, useEffect } from 'react';
import { SplashScreen } from './components/screens/SplashScreen';
import { LoginScreen } from './components/screens/LoginScreen';
import { PermissionScreen } from './components/screens/PermissionScreen';
import { MarkCheckInScreen } from './components/screens/MarkCheckInScreen';
import { HomeScreen } from './components/screens/HomeScreen';
import { GeofenceScreen } from './components/screens/GeofenceScreen';
import { FaceVerificationScreen } from './components/screens/FaceVerificationScreen';
import { VerificationResultScreen } from './components/screens/VerificationResultScreen';
import { SessionAlertScreen } from './components/screens/SessionAlertScreen';
import { AlertsListScreen } from './components/screens/AlertsListScreen';
import { ShiftsScreen } from './components/screens/ShiftsScreen';
import { ShiftDetailScreen } from './components/screens/ShiftDetailScreen';
import { LeaveScreen } from './components/screens/LeaveScreen';
import { LeaveRequestsScreen } from './components/screens/LeaveRequestsScreen';
import { IncidentReportScreen } from './components/screens/IncidentReportScreen';
import { IncidentReportsScreen } from './components/screens/IncidentReportsScreen';
import { AttendanceHistoryScreen } from './components/screens/AttendanceHistoryScreen';
import { ProfileScreen } from './components/screens/ProfileScreen';
import { HelpScreen } from './components/screens/HelpScreen';
import { BottomNav } from './components/ui/BottomNav';
import { DemoControls } from './components/DemoControls';

// Admin Dashboard
import { AdminLayout } from './components/admin/AdminLayout';
import type { AdminScreen } from './components/admin/AdminSidebar';
import { AdminLoginScreen } from './components/admin/screens/AdminLoginScreen';
import { DashboardScreen } from './components/admin/screens/DashboardScreen';
import { EmployeeManagementScreen } from './components/admin/screens/EmployeeManagementScreen';
import { AddEditEmployeeScreen } from './components/admin/screens/AddEditEmployeeScreen';
import { FaceEnrollmentScreen } from './components/admin/screens/FaceEnrollmentScreen';
import { SitesGeofencesScreen } from './components/admin/screens/SitesGeofencesScreen';
import { AddEditSiteScreen } from './components/admin/screens/AddEditSiteScreen';
import { ShiftManagementScreen } from './components/admin/screens/ShiftManagementScreen';
import { AssignShiftScreen } from './components/admin/screens/AssignShiftScreen';
import { AttendanceMonitoringScreen } from './components/admin/screens/AttendanceMonitoringScreen';
import { AttendanceDetailScreen } from './components/admin/screens/AttendanceDetailScreen';
import { SessionAlertsScreen } from './components/admin/screens/SessionAlertsScreen';
import { LeaveRequestsAdminScreen } from './components/admin/screens/LeaveRequestsAdminScreen';
import { LeaveRequestDetailScreen } from './components/admin/screens/LeaveRequestDetailScreen';
import { IncidentReportsAdminScreen } from './components/admin/screens/IncidentReportsAdminScreen';
import { IncidentDetailAdminScreen } from './components/admin/screens/IncidentDetailAdminScreen';
import { ReportsScreen } from './components/admin/screens/ReportsScreen';
import { NotificationsAdminScreen } from './components/admin/screens/NotificationsAdminScreen';
import { SettingsScreen } from './components/admin/screens/SettingsScreen';

type Screen =
  | 'splash'
  | 'login'
  | 'permission'
  | 'mark-check-in'
  | 'home'
  | 'geofence'
  | 'face-verification'
  | 'verification-result'
  | 'session-alert'
  | 'alerts'
  | 'shifts'
  | 'shift-detail'
  | 'leave'
  | 'leave-requests'
  | 'incident'
  | 'incident-reports'
  | 'attendance-history'
  | 'profile'
  | 'help';

type Tab = 'home' | 'shifts' | 'alerts' | 'reports' | 'profile';
type AppMode = 'mobile' | 'admin';

export default function App() {
  const [appMode, setAppMode] = useState<AppMode>('mobile');
  const [adminLoggedIn, setAdminLoggedIn] = useState(false);
  const [adminScreen, setAdminScreen] = useState<AdminScreen>('dashboard');

  const [currentScreen, setCurrentScreen] = useState<Screen>('splash');
  const [activeTab, setActiveTab] = useState<Tab>('home');
  const [verificationSuccess, setVerificationSuccess] = useState(true);

  useEffect(() => {
    const tabScreenMap: Record<Tab, Screen> = {
      home: 'home',
      shifts: 'shifts',
      alerts: 'alerts',
      reports: 'incident-reports',
      profile: 'profile',
    };

    const screen = tabScreenMap[activeTab];
    if (screen && currentScreen !== screen) {
      setCurrentScreen(screen);
    }
  }, [activeTab]);

  const showBottomNav = [
    'home',
    'shifts',
    'alerts',
    'incident-reports',
    'profile',
  ].includes(currentScreen);

  const handleNavigate = (screen: Screen) => {
    setCurrentScreen(screen);
  };

  const handleTabChange = (tab: string) => {
    setActiveTab(tab as Tab);
  };

  const handleVerificationComplete = () => {
    setVerificationSuccess(true);
    setCurrentScreen('verification-result');
  };

  const handleVerificationSuccess = () => {
    setCurrentScreen('home');
    setActiveTab('home');
  };

  const handleLogout = () => {
    setCurrentScreen('login');
  };

  // Admin Dashboard rendering
  if (appMode === 'admin') {
    if (!adminLoggedIn) {
      return (
        <div className="min-h-screen">
          {/* Mode switcher */}
          <div className="fixed top-4 right-4 z-50">
            <button onClick={() => setAppMode('mobile')} className="px-3 py-1.5 bg-white border border-gray-200 rounded-lg text-xs font-medium text-gray-600 shadow hover:bg-gray-50">
              ← Mobile App
            </button>
          </div>
          <AdminLoginScreen onLogin={() => setAdminLoggedIn(true)} />
        </div>
      );
    }

    const handleAdminNavigate = (screen: AdminScreen) => setAdminScreen(screen);
    const handleAdminLogout = () => { setAdminLoggedIn(false); setAdminScreen('dashboard'); };

    return (
      <AdminLayout current={adminScreen} onNavigate={handleAdminNavigate} onLogout={handleAdminLogout}>
        {/* Mode switcher */}
        <div className="fixed bottom-4 right-4 z-50">
          <button onClick={() => setAppMode('mobile')} className="px-3 py-1.5 bg-white border border-gray-200 rounded-lg text-xs font-medium text-gray-600 shadow hover:bg-gray-50">
            ← Mobile App
          </button>
        </div>

        {adminScreen === 'dashboard' && <DashboardScreen onNavigate={handleAdminNavigate} />}
        {adminScreen === 'employees' && <EmployeeManagementScreen onNavigate={handleAdminNavigate} />}
        {adminScreen === 'add-employee' && <AddEditEmployeeScreen onBack={() => setAdminScreen('employees')} />}
        {adminScreen === 'face-enrollment' && <FaceEnrollmentScreen onBack={() => setAdminScreen('employees')} />}
        {adminScreen === 'sites' && <SitesGeofencesScreen onNavigate={handleAdminNavigate} />}
        {adminScreen === 'add-site' && <AddEditSiteScreen onBack={() => setAdminScreen('sites')} />}
        {adminScreen === 'shifts' && <ShiftManagementScreen onNavigate={handleAdminNavigate} />}
        {adminScreen === 'assign-shift' && <AssignShiftScreen onBack={() => setAdminScreen('shifts')} />}
        {adminScreen === 'attendance' && <AttendanceMonitoringScreen onNavigate={handleAdminNavigate} />}
        {adminScreen === 'attendance-detail' && <AttendanceDetailScreen onBack={() => setAdminScreen('attendance')} />}
        {adminScreen === 'session-alerts' && <SessionAlertsScreen />}
        {adminScreen === 'leave-requests' && <LeaveRequestsAdminScreen onNavigate={handleAdminNavigate} />}
        {adminScreen === 'leave-detail' && <LeaveRequestDetailScreen onBack={() => setAdminScreen('leave-requests')} />}
        {adminScreen === 'incident-reports' && <IncidentReportsAdminScreen onNavigate={handleAdminNavigate} />}
        {adminScreen === 'incident-detail' && <IncidentDetailAdminScreen onBack={() => setAdminScreen('incident-reports')} />}
        {adminScreen === 'reports' && <ReportsScreen />}
        {adminScreen === 'notifications' && <NotificationsAdminScreen />}
        {adminScreen === 'settings' && <SettingsScreen />}
      </AdminLayout>
    );
  }

  return (
    <div className="min-h-screen bg-background max-w-[390px] mx-auto relative">
      {/* Admin mode switcher */}
      <div className="fixed top-4 right-4 z-50">
        <button onClick={() => setAppMode('admin')} className="px-3 py-1.5 bg-[#1E3A8A] text-white rounded-lg text-xs font-medium shadow hover:bg-[#1e3a8a]/90">
          Admin Dashboard →
        </button>
      </div>
      <DemoControls onNavigate={(screen) => setCurrentScreen(screen as Screen)} />

      {currentScreen === 'splash' && (
        <SplashScreen onComplete={() => setCurrentScreen('login')} />
      )}

      {currentScreen === 'login' && (
        <LoginScreen onLogin={() => setCurrentScreen('permission')} />
      )}

      {currentScreen === 'permission' && (
        <PermissionScreen onContinue={() => setCurrentScreen('mark-check-in')} />
      )}

      {currentScreen === 'mark-check-in' && (
        <MarkCheckInScreen
          onCheckIn={() => setCurrentScreen('geofence')}
          onSkip={() => setCurrentScreen('home')}
        />
      )}

      {currentScreen === 'home' && (
        <HomeScreen onNavigate={handleNavigate} />
      )}

      {currentScreen === 'geofence' && (
        <GeofenceScreen
          onVerify={() => setCurrentScreen('face-verification')}
          onBack={() => setCurrentScreen('home')}
        />
      )}

      {currentScreen === 'face-verification' && (
        <FaceVerificationScreen
          onSuccess={handleVerificationComplete}
          onBack={() => setCurrentScreen('geofence')}
        />
      )}

      {currentScreen === 'verification-result' && (
        <VerificationResultScreen
          success={verificationSuccess}
          onContinue={handleVerificationSuccess}
          onRetry={() => setCurrentScreen('face-verification')}
        />
      )}

      {currentScreen === 'session-alert' && (
        <SessionAlertScreen
          onRespond={() => setCurrentScreen('geofence')}
          onBack={() => setCurrentScreen('home')}
        />
      )}

      {currentScreen === 'alerts' && <AlertsListScreen />}

      {currentScreen === 'shifts' && (
        <ShiftsScreen onNavigate={handleNavigate} />
      )}

      {currentScreen === 'shift-detail' && (
        <ShiftDetailScreen
          onBack={() => setCurrentScreen('shifts')}
          onStartVerification={() => setCurrentScreen('geofence')}
        />
      )}

      {currentScreen === 'leave' && (
        <LeaveScreen
          onBack={() => setCurrentScreen('home')}
          onSubmit={() => {
            setCurrentScreen('home');
          }}
        />
      )}

      {currentScreen === 'leave-requests' && <LeaveRequestsScreen />}

      {currentScreen === 'incident' && (
        <IncidentReportScreen
          onBack={() => setCurrentScreen('home')}
          onSubmit={() => {
            setCurrentScreen('incident-reports');
            setActiveTab('reports');
          }}
        />
      )}

      {currentScreen === 'incident-reports' && <IncidentReportsScreen />}

      {currentScreen === 'attendance-history' && <AttendanceHistoryScreen />}

      {currentScreen === 'profile' && (
        <ProfileScreen onNavigate={handleNavigate} onLogout={handleLogout} />
      )}

      {currentScreen === 'help' && (
        <HelpScreen onBack={() => setCurrentScreen('profile')} />
      )}

      {showBottomNav && (
        <BottomNav activeTab={activeTab} onTabChange={handleTabChange} />
      )}
    </div>
  );
}

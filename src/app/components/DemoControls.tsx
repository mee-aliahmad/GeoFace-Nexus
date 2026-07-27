import { useState } from 'react';
import { Settings } from 'lucide-react';

interface DemoControlsProps {
  onNavigate: (screen: string) => void;
}

export function DemoControls({ onNavigate }: DemoControlsProps) {
  const [isOpen, setIsOpen] = useState(false);

  const screens = [
    { id: 'splash', label: 'Splash Screen' },
    { id: 'login', label: 'Login Screen' },
    { id: 'permission', label: 'Permission Screen' },
    { id: 'mark-check-in', label: 'Mark Check-In' },
    { id: 'home', label: 'Home Dashboard' },
    { id: 'geofence', label: 'Geofence Screen' },
    { id: 'face-verification', label: 'Face Verification' },
    { id: 'verification-result', label: 'Verification Result' },
    { id: 'session-alert', label: 'Session Alert' },
    { id: 'alerts', label: 'Alerts List' },
    { id: 'shifts', label: 'My Shifts' },
    { id: 'shift-detail', label: 'Shift Details' },
    { id: 'leave', label: 'Apply Leave' },
    { id: 'leave-requests', label: 'Leave Requests' },
    { id: 'incident', label: 'Report Incident' },
    { id: 'incident-reports', label: 'Incident Reports' },
    { id: 'attendance-history', label: 'Attendance History' },
    { id: 'profile', label: 'Profile' },
    { id: 'help', label: 'Help & Support' },
  ];

  return (
    <div className="fixed top-4 right-4 z-50">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="bg-primary text-primary-foreground p-3 rounded-full shadow-lg hover:bg-primary/90 transition-all"
      >
        <Settings className="w-5 h-5" />
      </button>

      {isOpen && (
        <div className="absolute top-14 right-0 bg-card border border-border rounded-xl shadow-xl w-64 max-h-96 overflow-y-auto">
          <div className="p-3 border-b border-border sticky top-0 bg-card">
            <h4 className="font-bold text-foreground text-sm">Demo Navigation</h4>
          </div>
          <div className="p-2">
            {screens.map((screen) => (
              <button
                key={screen.id}
                onClick={() => {
                  onNavigate(screen.id);
                  setIsOpen(false);
                }}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-muted text-sm text-foreground font-medium transition-colors"
              >
                {screen.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

import { Bell, Calendar, CheckCircle, XCircle, AlertCircle, FileText } from 'lucide-react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';

export function NotificationsScreen() {
  const notifications = [
    {
      id: 1,
      icon: CheckCircle,
      iconColor: 'text-secondary',
      iconBg: 'bg-secondary/10',
      title: 'Attendance Verified',
      message: 'Your check-in for Central Plaza Mall has been verified successfully',
      time: '5 minutes ago',
      read: false,
    },
    {
      id: 2,
      icon: AlertCircle,
      iconColor: 'text-accent',
      iconBg: 'bg-accent/10',
      title: 'Session Alert Reminder',
      message: 'You have a pending session alert. Please respond within 8 minutes',
      time: '15 minutes ago',
      read: false,
    },
    {
      id: 3,
      icon: Calendar,
      iconColor: 'text-primary',
      iconBg: 'bg-primary/10',
      title: 'Shift Assigned',
      message: 'New shift assigned: Tech Park Office - May 16, 2026, 09:00 AM',
      time: '2 hours ago',
      read: false,
    },
    {
      id: 4,
      icon: CheckCircle,
      iconColor: 'text-secondary',
      iconBg: 'bg-secondary/10',
      title: 'Leave Approved',
      message: 'Your leave request for May 20, 2026 has been approved',
      time: 'Yesterday',
      read: true,
    },
    {
      id: 5,
      icon: FileText,
      iconColor: 'text-info',
      iconBg: 'bg-info/10',
      title: 'Incident Report Updated',
      message: 'Your incident report #1234 status changed to "Resolved"',
      time: '2 days ago',
      read: true,
    },
    {
      id: 6,
      icon: XCircle,
      iconColor: 'text-danger',
      iconBg: 'bg-danger/10',
      title: 'Missed Alert',
      message: 'You missed a session alert during your shift at Industrial Zone',
      time: '3 days ago',
      read: true,
    },
  ];

  return (
    <div className="h-screen w-full bg-background overflow-y-auto pb-24">
      <div className="bg-primary p-6 pb-8">
        <h1 className="text-2xl font-bold text-white mb-1">Notifications</h1>
        <p className="text-white/80 text-sm">Stay updated with your activity</p>
      </div>

      <div className="px-6 space-y-2 -mt-4 pb-6">
        {notifications.map((notification) => {
          const Icon = notification.icon;
          return (
            <Card
              key={notification.id}
              className={`${!notification.read ? 'border-primary/20 bg-primary/5' : ''}`}
            >
              <div className="flex gap-3">
                <div className={`${notification.iconBg} p-2 rounded-lg h-fit`}>
                  <Icon className={`w-5 h-5 ${notification.iconColor}`} />
                </div>
                <div className="flex-1">
                  <div className="flex items-start justify-between mb-1">
                    <h4 className="font-semibold text-foreground">{notification.title}</h4>
                    {!notification.read && (
                      <div className="w-2 h-2 bg-primary rounded-full mt-1.5" />
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground mb-2">{notification.message}</p>
                  <p className="text-xs text-muted-foreground">{notification.time}</p>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

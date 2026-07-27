import { Bell, Calendar, CheckCircle, XCircle, AlertCircle, FileText } from 'lucide-react';
import { useNotificationStore } from '@/store/notificationStore';
import { getRelativeTime } from '@/utils/formatters';

const iconMap: Record<string, { icon: typeof Bell; color: string; bg: string }> = {
  attendance: { icon: CheckCircle, color: 'text-secondary', bg: 'bg-secondary/10' },
  alert: { icon: AlertCircle, color: 'text-accent', bg: 'bg-accent/10' },
  shift: { icon: Calendar, color: 'text-primary', bg: 'bg-primary/10' },
  leave: { icon: CheckCircle, color: 'text-secondary', bg: 'bg-secondary/10' },
  incident: { icon: FileText, color: 'text-info', bg: 'bg-info/10' },
  system: { icon: XCircle, color: 'text-danger', bg: 'bg-danger/10' },
};

export default function NotificationsPage() {
  const { notifications, markRead } = useNotificationStore();

  return (
    <div className="h-screen w-full bg-background overflow-y-auto pb-24">
      <div className="bg-primary p-6 pb-8">
        <h1 className="text-2xl font-bold text-white mb-1">Notifications</h1>
        <p className="text-white/80 text-sm">Stay updated with your activity</p>
      </div>

      <div className="px-6 space-y-2 -mt-4 pb-6">
        {notifications.map((notification) => {
          const config = iconMap[notification.category] || iconMap.system;
          const Icon = config.icon;
          return (
            <div
              key={notification.id}
              onClick={() => markRead(notification.id)}
              className={`bg-card rounded-2xl border border-border shadow-sm p-5 cursor-pointer ${!notification.read ? 'border-primary/20 bg-primary/5' : ''}`}
            >
              <div className="flex gap-3">
                <div className={`${config.bg} p-2 rounded-lg h-fit`}>
                  <Icon className={`w-5 h-5 ${config.color}`} />
                </div>
                <div className="flex-1">
                  <div className="flex items-start justify-between mb-1">
                    <h4 className="font-semibold text-foreground">{notification.title}</h4>
                    {!notification.read && (
                      <div className="w-2 h-2 bg-primary rounded-full mt-1.5" />
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground mb-2">{notification.description}</p>
                  <p className="text-xs text-muted-foreground">{getRelativeTime(notification.timestamp)}</p>
                </div>
              </div>
            </div>
          );
        })}
        {notifications.length === 0 && <div className="text-center py-12 text-muted-foreground text-sm">No notifications</div>}
      </div>
    </div>
  );
}

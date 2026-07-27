import { useState } from 'react';
import { Bell, CheckCircle, AlertTriangle, Calendar, FileWarning, Clock, MapPin, Check, Trash2 } from 'lucide-react';
import { useNotificationStore } from '@/store/notificationStore';
import type { NotificationCategoryType } from '@/constants/enums';
import { getRelativeTime } from '@/utils/formatters';

const categoryIcons: Record<string, { icon: typeof Bell; color: string; bg: string }> = {
  attendance: { icon: CheckCircle, color: 'text-green-600', bg: 'bg-green-50' },
  alert: { icon: AlertTriangle, color: 'text-amber-600', bg: 'bg-amber-50' },
  leave: { icon: Calendar, color: 'text-blue-600', bg: 'bg-blue-50' },
  incident: { icon: FileWarning, color: 'text-red-600', bg: 'bg-red-50' },
  shift: { icon: Clock, color: 'text-purple-600', bg: 'bg-purple-50' },
  system: { icon: MapPin, color: 'text-gray-600', bg: 'bg-gray-100' },
};

const priorityBadge: Record<string, string> = { low: '', normal: '', high: 'bg-amber-50 text-amber-600 border border-amber-200', urgent: 'bg-red-50 text-red-600 border border-red-200' };

const tabs: { key: 'all' | NotificationCategoryType; label: string }[] = [
  { key: 'all', label: 'All' }, { key: 'attendance', label: 'Attendance' }, { key: 'alert', label: 'Alerts' },
  { key: 'leave', label: 'Leave' }, { key: 'incident', label: 'Incidents' }, { key: 'shift', label: 'Shifts' },
  { key: 'system', label: 'System' },
];

export default function AdminNotificationsPage() {
  const { notifications, markRead, markAllRead, getUnreadCount } = useNotificationStore();
  const [tab, setTab] = useState<'all' | NotificationCategoryType>('all');
  const filtered = tab === 'all' ? notifications : notifications.filter((n) => n.category === tab);
  const unreadCount = getUnreadCount();

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <p className="text-sm text-gray-500">{unreadCount} unread notifications</p>
        {unreadCount > 0 && (
          <button onClick={markAllRead} className="px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 flex items-center gap-2 hover:bg-gray-50">
            <Check className="w-4 h-4" /> Mark All Read
          </button>
        )}
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-100 flex gap-2 overflow-x-auto">
          {tabs.map((t) => (
            <button key={t.key} onClick={() => setTab(t.key)} className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${tab === t.key ? 'bg-[#1E3A8A] text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>{t.label}</button>
          ))}
        </div>

        <div className="divide-y divide-gray-100">
          {filtered.map((n) => {
            const config = categoryIcons[n.category] || categoryIcons.system;
            const Icon = config.icon;
            return (
              <div key={n.id} onClick={() => markRead(n.id)} className={`flex items-start gap-4 px-5 py-4 hover:bg-gray-50 transition-colors cursor-pointer ${!n.read ? 'bg-blue-50/30' : ''}`}>
                <div className={`w-9 h-9 rounded-full ${config.bg} flex items-center justify-center flex-shrink-0 mt-0.5`}>
                  <Icon className={`w-4 h-4 ${config.color}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className={`text-sm ${n.read ? 'text-gray-600' : 'font-semibold text-gray-900'} truncate`}>{n.title}</p>
                    {!n.read && <span className="w-2 h-2 rounded-full bg-[#1E3A8A] flex-shrink-0" />}
                    {(n.priority === 'high' || n.priority === 'urgent') && <span className={`px-1.5 py-0.5 text-[9px] font-semibold rounded ${priorityBadge[n.priority]}`}>{n.priority}</span>}
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{n.description}</p>
                </div>
                <span className="text-[10px] text-gray-400 flex-shrink-0 mt-1">{getRelativeTime(n.timestamp)}</span>
              </div>
            );
          })}
          {filtered.length === 0 && <div className="py-16 text-center text-gray-400 text-sm">No notifications found</div>}
        </div>
      </div>
    </div>
  );
}

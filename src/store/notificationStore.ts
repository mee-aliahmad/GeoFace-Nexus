import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { persistConfig } from './persistConfig';
import type { Notification } from '@/types';
import type { NotificationCategoryType, NotificationPriorityType } from '@/constants/enums';
import { notifications as initialNotifications } from '@/data/notifications';

interface NotificationState {
  notifications: Notification[];
  getByCategory: (category: NotificationCategoryType) => Notification[];
  getByPriority: (priority: NotificationPriorityType) => Notification[];
  getUnreadCount: () => number;
  markRead: (id: string) => void;
  markAllRead: () => void;
  addNotification: (data: Omit<Notification, 'id' | 'read' | 'timestamp'>) => void;
}

export const useNotificationStore = create<NotificationState>()(
  persist(
    (set, get) => ({
      notifications: initialNotifications,
      getByCategory: (category) => get().notifications.filter((n) => n.category === category),
      getByPriority: (priority) => get().notifications.filter((n) => n.priority === priority),
      getUnreadCount: () => get().notifications.filter((n) => !n.read).length,
      markRead: (id) => { set((s) => ({ notifications: s.notifications.map((n) => n.id === id ? { ...n, read: true } : n) })); },
      markAllRead: () => { set((s) => ({ notifications: s.notifications.map((n) => ({ ...n, read: true })) })); },
      addNotification: (data) => {
        const notification: Notification = { ...data, id: `NTF-${Date.now()}`, read: false, timestamp: new Date().toISOString() };
        set((s) => ({ notifications: [notification, ...s.notifications] }));
      },
    }),
    persistConfig('geoface-notifications')
  )
);

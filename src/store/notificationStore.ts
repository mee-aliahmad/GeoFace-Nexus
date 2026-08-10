import { create } from 'zustand';
import type { Notification } from '@/types';
import type { NotificationCategoryType, NotificationPriorityType } from '@/constants/enums';
import { api } from '@/lib/api';

interface NotificationState {
  notifications: Notification[];
  loading: boolean;
  error: string | null;
  fetch: () => Promise<void>;
  getByCategory: (category: NotificationCategoryType) => Notification[];
  getByPriority: (priority: NotificationPriorityType) => Notification[];
  getUnreadCount: () => number;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
}

/**
 * Notifications are raised server-side as a side effect of the action that
 * caused them (leave approved, incident reviewed, alert sent), so there is no
 * client-side addNotification: one written here would exist on a single device
 * and vanish on the next fetch.
 */
export const useNotificationStore = create<NotificationState>()((set, get) => ({
  notifications: [],
  loading: false,
  error: null,

  fetch: async () => {
    set({ loading: true, error: null });
    const result = await api.get<Notification[]>('/notifications');
    if (result.success && result.data) set({ notifications: result.data, loading: false });
    else set({ loading: false, error: result.error ?? 'Could not load notifications' });
  },

  getByCategory: (category) => get().notifications.filter((n) => n.category === category),
  getByPriority: (priority) => get().notifications.filter((n) => n.priority === priority),
  getUnreadCount: () => get().notifications.filter((n) => !n.read).length,

  markRead: async (id) => {
    // Optimistic: the badge should drop immediately. A failure is corrected by
    // the next fetch rather than blocking the tap.
    set((s) => ({
      notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
    await api.post(`/notifications/${id}/read`);
  },

  markAllRead: async () => {
    set((s) => ({ notifications: s.notifications.map((n) => ({ ...n, read: true })) }));
    await api.post('/notifications/read-all');
  },
}));

import { CheckCircle, XCircle, AlertTriangle, LogIn, LogOut, FileWarning, Calendar, Clock } from 'lucide-react';
import type { ActivityTimelineEvent } from '@/types';

const eventConfig: Record<string, { icon: typeof CheckCircle; color: string; bg: string }> = {
  'check-in': { icon: LogIn, color: 'text-green-600', bg: 'bg-green-50' },
  'check-out': { icon: LogOut, color: 'text-blue-600', bg: 'bg-blue-50' },
  'alert-verified': { icon: CheckCircle, color: 'text-green-600', bg: 'bg-green-50' },
  'alert-missed': { icon: AlertTriangle, color: 'text-amber-600', bg: 'bg-amber-50' },
  'incident-submitted': { icon: FileWarning, color: 'text-red-600', bg: 'bg-red-50' },
  'leave-submitted': { icon: Calendar, color: 'text-blue-600', bg: 'bg-blue-50' },
  'shift-started': { icon: Clock, color: 'text-primary', bg: 'bg-primary/10' },
  'shift-completed': { icon: CheckCircle, color: 'text-green-600', bg: 'bg-green-50' },
};

interface ActivityTimelineProps { events: ActivityTimelineEvent[]; maxItems?: number; showEmployee?: boolean; }

export function ActivityTimeline({ events, maxItems, showEmployee = false }: ActivityTimelineProps) {
  const items = maxItems ? events.slice(0, maxItems) : events;
  return (
    <div className="space-y-0">
      {items.map((event, idx) => {
        const config = eventConfig[event.type] || eventConfig['check-in'];
        const Icon = config.icon;
        const isLast = idx === items.length - 1;
        return (
          <div key={event.id} className="flex gap-3">
            <div className="flex flex-col items-center">
              <div className={`w-8 h-8 rounded-full ${config.bg} flex items-center justify-center flex-shrink-0`}>
                <Icon className={`w-4 h-4 ${config.color}`} />
              </div>
              {!isLast && <div className="w-px flex-1 bg-gray-200 my-1" />}
            </div>
            <div className={`flex-1 ${!isLast ? 'pb-4' : ''}`}>
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-gray-900">{event.title}</p>
                <span className="text-xs text-gray-400">{new Date(event.timestamp).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
              {showEmployee && <p className="text-xs text-primary font-medium">{event.employeeName}</p>}
              <p className="text-xs text-gray-500 mt-0.5">{event.description}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

import { CheckCircle, XCircle, Clock, AlertCircle } from 'lucide-react';

interface StatusBadgeProps {
  status: 'verified' | 'pending' | 'failed' | 'missed' | 'active' | 'completed' | 'upcoming';
  className?: string;
}

export function StatusBadge({ status, className = '' }: StatusBadgeProps) {
  const configs = {
    verified: {
      icon: CheckCircle,
      text: 'Verified',
      className: 'bg-secondary/10 text-secondary border border-secondary/20',
    },
    pending: {
      icon: Clock,
      text: 'Pending',
      className: 'bg-accent/10 text-accent border border-accent/20',
    },
    failed: {
      icon: XCircle,
      text: 'Failed',
      className: 'bg-danger/10 text-danger border border-danger/20',
    },
    missed: {
      icon: AlertCircle,
      text: 'Missed',
      className: 'bg-danger/10 text-danger border border-danger/20',
    },
    active: {
      icon: CheckCircle,
      text: 'Active',
      className: 'bg-secondary/10 text-secondary border border-secondary/20',
    },
    completed: {
      icon: CheckCircle,
      text: 'Completed',
      className: 'bg-muted text-muted-foreground border border-border',
    },
    upcoming: {
      icon: Clock,
      text: 'Upcoming',
      className: 'bg-info/10 text-info border border-info/20',
    },
  };

  const config = configs[status];
  const Icon = config.icon;

  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-semibold ${config.className} ${className}`}>
      <Icon className="w-4 h-4" />
      {config.text}
    </span>
  );
}

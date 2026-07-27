import type { ReactNode } from 'react';

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  variant?: 'page' | 'inline';
  action?: { label: string; onClick: () => void };
}

export function EmptyState({ icon, title, description, variant = 'page', action }: EmptyStateProps) {
  const wrapper = variant === 'page' ? 'h-[60vh] w-full flex items-center justify-center px-6' : 'py-12 px-6';
  return (
    <div className={wrapper}>
      <div className="text-center">
        <div className="bg-muted/50 p-6 rounded-full inline-flex mb-4">{icon}</div>
        <h3 className="font-bold text-foreground text-lg mb-2">{title}</h3>
        <p className="text-sm text-muted-foreground mb-6 max-w-xs mx-auto">{description}</p>
        {action && (
          <button onClick={action.onClick} className="px-6 py-3 bg-primary text-primary-foreground rounded-xl font-semibold hover:bg-primary/90 transition-colors">{action.label}</button>
        )}
      </div>
    </div>
  );
}

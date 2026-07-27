import { ReactNode } from 'react';
import { Card } from '../ui/Card';

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  action?: {
    label: string;
    onClick: () => void;
  };
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="h-screen w-full bg-background flex items-center justify-center px-6 pb-24">
      <Card className="text-center py-12">
        <div className="bg-muted/50 p-6 rounded-full inline-flex mb-4">
          {icon}
        </div>
        <h3 className="font-bold text-foreground text-lg mb-2">{title}</h3>
        <p className="text-sm text-muted-foreground mb-6 max-w-xs mx-auto">{description}</p>
        {action && (
          <button
            onClick={action.onClick}
            className="px-6 py-3 bg-primary text-primary-foreground rounded-xl font-semibold"
          >
            {action.label}
          </button>
        )}
      </Card>
    </div>
  );
}

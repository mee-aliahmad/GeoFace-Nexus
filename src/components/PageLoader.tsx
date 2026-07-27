interface PageLoaderProps { variant?: 'card' | 'table' | 'form'; rows?: number; }

function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`bg-muted animate-pulse rounded ${className}`} />;
}

export function PageLoader({ variant = 'card', rows = 3 }: PageLoaderProps) {
  if (variant === 'table') {
    return (
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-100 flex gap-3">
          <Skeleton className="h-9 w-64" /><Skeleton className="h-9 w-32" /><Skeleton className="h-9 w-32" />
        </div>
        <div className="divide-y divide-gray-100">
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 px-4 py-3">
              <Skeleton className="h-4 w-16" /><Skeleton className="h-4 w-32" /><Skeleton className="h-4 w-24" /><Skeleton className="h-4 w-20" /><Skeleton className="h-4 w-16" />
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (variant === 'form') {
    return (
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 max-w-3xl space-y-5">
        <Skeleton className="h-6 w-48 mb-6" />
        <div className="grid grid-cols-2 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (<div key={i}><Skeleton className="h-4 w-24 mb-2" /><Skeleton className="h-10 w-full" /></div>))}
        </div>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-3">
          <Skeleton className="h-4 w-24" /><Skeleton className="h-8 w-16" /><Skeleton className="h-3 w-32" />
        </div>
      ))}
    </div>
  );
}

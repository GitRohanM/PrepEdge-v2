import { cn } from '@/lib/utils';

export function Skeleton({ className }) {
  return <div aria-hidden="true" className={cn('state-skeleton rounded-md max-w-full', className)} />;
}

export function SkeletonText({ lines = 3, className }) {
  return (
    <div className={cn('space-y-2', className)}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={cn('h-3', i === lines - 1 ? 'w-2/3' : 'w-full')} />
      ))}
    </div>
  );
}

export function SkeletonCard({ className, label = 'Loading' }) {
  return (
    <div role="status" className={cn('state-card space-y-3', className)}>
      <span className="sr-only">{label}</span>
      <div className="flex items-center gap-3">
        <Skeleton className="h-9 w-9 rounded-xl shrink-0" />
        <Skeleton className="h-4 w-1/3" />
      </div>
      <SkeletonText lines={2} />
    </div>
  );
}

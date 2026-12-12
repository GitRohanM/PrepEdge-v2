import { cn } from '@/lib/utils';

/**
 * Animated skeleton placeholder. Used inside dashboard cards while async data
 * is loading so the layout doesn't shift in once the real content arrives.
 *
 * Usage:
 *   <SkeletonCard className="h-32" />
 *   <SkeletonText lines={3} />
 */
export function Skeleton({ className }) {
  return (
    <div
      className={cn(
        'animate-pulse rounded-md bg-slate-200/70 dark:bg-slate-700/40',
        className
      )}
    />
  );
}

export function SkeletonCard({ className }) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-slate-100 bg-white p-5 shadow-sm space-y-3',
        className
      )}
    >
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="h-8 w-1/2" />
      <Skeleton className="h-3 w-2/3" />
    </div>
  );
}

export function SkeletonText({ lines = 3, className }) {
  return (
    <div className={cn('space-y-2', className)}>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} className={cn('h-3', i === lines - 1 ? 'w-2/3' : 'w-full')} />
      ))}
    </div>
  );
}

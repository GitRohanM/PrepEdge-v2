'use client';
import { AlertTriangle, RefreshCw } from 'lucide-react';

/**
 * Shared error state component for dashboard pages.
 * Usage:
 *   const [error, setError] = useState(null);
 *   if (error) return <ErrorCard message={error} onRetry={() => { setError(null); loadData(); }} />;
 */
export function ErrorCard({ message = 'Something went wrong.', onRetry, className = '' }) {
  return (
    <div className={`flex flex-col items-center justify-center min-h-[260px] gap-4 p-8 ${className}`}>
      <div className="w-14 h-14 rounded-2xl bg-red-50 border border-red-100 flex items-center justify-center">
        <AlertTriangle size={26} className="text-red-400" />
      </div>
      <div className="text-center max-w-xs">
        <p className="font-semibold text-slate-800 mb-1">Unable to load data</p>
        <p className="text-sm text-slate-500 leading-relaxed">{message}</p>
      </div>
      {onRetry && (
        <button
          onClick={onRetry}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-700 transition-colors"
        >
          <RefreshCw size={14} />
          Try again
        </button>
      )}
    </div>
  );
}

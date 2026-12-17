'use client';

import { AlertTriangle, RefreshCw } from 'lucide-react';
import { EmptyState } from './empty-state';

export function ErrorCard({ message = 'Something went wrong.', onRetry, className = '', compact }) {
  return (
    <EmptyState role="alert" title="Unable to load data" description={message}
      icon={AlertTriangle} className={className} compact={compact}>
      {onRetry && (
        <button type="button" onClick={onRetry} className="ink-button small">
          <RefreshCw size={15} aria-hidden="true" /> Try again
        </button>
      )}
    </EmptyState>
  );
}

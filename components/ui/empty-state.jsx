import { MessageCircleMore, Sparkle } from 'lucide-react';

export function EmptyState({ title, description, icon: Icon = MessageCircleMore, children, compact = false, className = '', role = 'status' }) {
  return (
    <div className={`empty-state ${compact ? 'is-compact' : ''} ${className}`} role={role}>
      <span className="state-art" aria-hidden="true">
        <Icon size={28} strokeWidth={2} />
        <Sparkle size={19} />
      </span>
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {children}
    </div>
  );
}

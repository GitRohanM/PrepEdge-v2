import React from 'react'

interface PillProps {
  children: React.ReactNode
  variant?:
    | 'success'
    | 'warning'
    | 'danger'
    | 'info'
    | 'purple'
    | 'muted'
    | 'blue'
  className?: string
  size?: 'xs' | 'sm'
}

const variantStyles = {
  success: 'bg-emerald-50 text-emerald-800 border-emerald-100 dark:bg-emerald-950 dark:text-emerald-200 dark:border-emerald-800',
  warning: 'bg-amber-50 text-amber-800 border-amber-100 dark:bg-amber-950 dark:text-amber-200 dark:border-amber-800',
  danger: 'bg-red-50 text-red-800 border-red-100 dark:bg-red-950 dark:text-red-200 dark:border-red-800',
  info: 'bg-indigo-50 text-indigo-800 border-indigo-100 dark:bg-indigo-950 dark:text-indigo-200 dark:border-indigo-800',
  purple: 'bg-purple-50 text-purple-800 border-purple-100 dark:bg-purple-950 dark:text-purple-200 dark:border-purple-800',
  muted: 'bg-slate-100 text-muted-foreground border-slate-200 dark:bg-slate-800 dark:border-slate-700',
  blue: 'bg-blue-50 text-blue-800 border-blue-100 dark:bg-blue-950 dark:text-blue-200 dark:border-blue-800',
}

export function Pill({
  children,
  variant = 'info',
  className = '',
  size = 'xs',
}: PillProps) {
  const sizeClasses =
    size === 'xs' ? 'px-2 py-0.5 text-[10px]' : 'px-3 py-1 text-xs'
  return (
    <span
      className={`inline-flex items-center gap-1 font-semibold uppercase tracking-wide rounded-full border ${sizeClasses} ${variantStyles[variant]} ${className}`}
    >
      {children}
    </span>
  )
}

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
  success: 'bg-emerald-50 text-emerald-600 border-emerald-100',
  warning: 'bg-amber-50 text-amber-600 border-amber-100',
  danger: 'bg-red-50 text-red-600 border-red-100',
  info: 'bg-indigo-50 text-indigo-600 border-indigo-100',
  purple: 'bg-purple-50 text-purple-600 border-purple-100',
  muted: 'bg-slate-100 text-slate-500 border-slate-200',
  blue: 'bg-blue-50 text-blue-600 border-blue-100',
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

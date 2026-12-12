import React from 'react'

interface GradientButtonProps {
  children: React.ReactNode
  className?: string
  onClick?: () => void
  fullWidth?: boolean
  size?: 'sm' | 'md' | 'lg'
}

export function GradientButton({
  children,
  className = '',
  onClick,
  fullWidth = false,
  size = 'md',
}: GradientButtonProps) {
  const sizeClasses = {
    sm: 'px-3 py-1.5 text-xs rounded-lg',
    md: 'px-5 py-2.5 text-sm rounded-xl',
    lg: 'px-6 py-3 text-base rounded-xl',
  }
  return (
    <button
      className={`gradient-btn ${sizeClasses[size]} ${fullWidth ? 'w-full' : ''} flex items-center justify-center gap-2 font-semibold ${className}`}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

import React from 'react'

interface CardProps {
  children: React.ReactNode
  className?: string
  hover?: boolean
  style?: React.CSSProperties
  onClick?: () => void
}

export function Card({
  children,
  className = '',
  hover = false,
  style,
  onClick,
}: CardProps) {
  return (
    <div
      className={`card-base ${hover ? 'card-hover' : ''} ${className}`}
      style={style}
      onClick={onClick}
    >
      {children}
    </div>
  )
}

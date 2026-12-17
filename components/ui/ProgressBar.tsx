import React from 'react'

interface ProgressBarProps {
  value: number
  label: string
  color?: string
  height?: number
  className?: string
  gradient?: boolean
}

export function ProgressBar({
  value, label, color = 'var(--meter-purple)', height = 8, className = '', gradient = false,
}: ProgressBarProps) {
  const percent = Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0
  const background = gradient ? 'linear-gradient(110deg, var(--meter-blue), var(--meter-purple))' : color
  return (
    <div className={`progress-track ${className}`} style={{ height }}
      role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
      <div className="progress-fill" style={{ background, width: `${percent}%` }} />
    </div>
  )
}

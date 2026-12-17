import React, { useId } from 'react'
import { CountUp } from './count-up'

interface ProgressRingProps {
  value: number
  max: number
  size?: number
  strokeWidth?: number
  color?: string
  label?: string
  className?: string
  showGrade?: boolean
}

function gradeFor(percent: number) {
  if (percent >= 90) return 'A+'
  if (percent >= 80) return 'A'
  if (percent >= 70) return 'B'
  if (percent >= 60) return 'C'
  if (percent >= 45) return 'D'
  return 'F'
}

export function ProgressRing({
  value, max, size = 100, strokeWidth = 8, color = 'var(--meter-purple)',
  label, className = '', showGrade = false,
}: ProgressRingProps) {
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const percent = max > 0 ? Math.min(100, Math.max(0, value / max * 100)) : 0
  const gradId = 'ring-' + useId().replace(/:/g, '')
  const scoreFontSize = size >= 120 ? 'text-3xl' : size >= 80 ? 'text-xl' : 'text-sm'

  return (
    <div className={`flex flex-col items-center gap-1.5 ${className}`}>
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
          <circle cx={size/2} cy={size/2} r={radius} fill="none" stroke="var(--progress-track)" strokeWidth={strokeWidth} />
          {color === 'gradient' && (
            <defs>
              <linearGradient id={gradId} x2="100%" y2="100%">
                <stop offset="0%" stopColor="var(--meter-blue)" />
                <stop offset="100%" stopColor="var(--meter-purple)" />
              </linearGradient>
            </defs>
          )}
          <circle className="progress-arc" cx={size/2} cy={size/2} r={radius} fill="none"
            stroke={color === 'gradient' ? `url(#${gradId})` : color}
            strokeWidth={strokeWidth} strokeLinecap="round" strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - percent / 100)}
            style={{ '--circumference': circumference } as React.CSSProperties}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          {showGrade && <span className="text-xs font-bold text-muted-foreground">Grade {gradeFor(percent)}</span>}
          <span className={`${scoreFontSize} font-extrabold leading-none`}><CountUp value={value} /></span>
          <span className={`${size >= 75 ? 'text-xs' : 'text-[9px]'} text-muted-foreground font-bold`}>
            {size >= 75 ? `out of ${max}` : `/${max}`}
          </span>
        </div>
      </div>
      {label && <span className="text-[11px] font-bold text-muted-foreground text-center">{label}</span>}
    </div>
  )
}

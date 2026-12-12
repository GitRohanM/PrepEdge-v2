import React, { useId } from 'react'
import { motion } from 'framer-motion'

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

function getGrade(score: number): { letter: string; color: string } {
  if (score >= 90) return { letter: 'A+', color: '#10b981' }
  if (score >= 80) return { letter: 'A', color: '#22c55e' }
  if (score >= 70) return { letter: 'B', color: '#3b82f6' }
  if (score >= 60) return { letter: 'C', color: '#f59e0b' }
  if (score >= 45) return { letter: 'D', color: '#f97316' }
  return { letter: 'F', color: '#ef4444' }
}

function getScoreColor(score: number): string {
  if (score >= 80) return '#10b981'
  if (score >= 60) return '#3b82f6'
  if (score >= 45) return '#f59e0b'
  return '#ef4444'
}

export function ProgressRing({
  value,
  max,
  size = 100,
  strokeWidth = 8,
  color = '#3b82f6',
  label,
  className = '',
  showGrade = false,
}: ProgressRingProps) {
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const percentage = max > 0 ? (value / max) * 100 : 0
  const offset = circumference - (percentage / 100) * circumference
  const idSuffix = useId().replace(/:/g, '')
  const gradId = `ring-grad-${idSuffix}`
  const grade = getGrade(percentage)
  const scoreColor = getScoreColor(percentage)

  // Scale inner text sizes relative to ring size
  const scoreFontSize = size >= 120 ? 'text-3xl' : size >= 80 ? 'text-xl' : 'text-lg'
  const gradeFontSize = size >= 120 ? 'text-sm' : 'text-xs'
  const labelFontSize = size >= 120 ? 'text-[10px]' : 'text-[9px]'

  return (
    <div className={`flex flex-col items-center gap-1.5 ${className}`}>
      {/* Ring container with centered inner content */}
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          {/* Background track */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            className="stroke-slate-200/70 dark:stroke-slate-800/60"
            strokeWidth={strokeWidth}
          />
          <defs>
            <linearGradient
              id={gradId}
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
            >
              <stop offset="0%" stopColor="#3b82f6" />
              <stop offset="100%" stopColor="#a855f7" />
            </linearGradient>
          </defs>
          {/* Animated progress arc */}
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color === 'gradient' ? `url(#${gradId})` : color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{
              strokeDashoffset: circumference,
            }}
            animate={{
              strokeDashoffset: offset,
            }}
            transition={{
              duration: 1,
              ease: 'easeOut',
            }}
          />
        </svg>

        {/* Centered content INSIDE the ring */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          {showGrade && (
            <motion.span
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.5, duration: 0.3 }}
              className={`${gradeFontSize} font-black uppercase tracking-wider`}
              style={{ color: grade.color }}
            >
              Grade {grade.letter}
            </motion.span>
          )}
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3, duration: 0.4 }}
            className={`${scoreFontSize} font-extrabold leading-none`}
            style={{ color: scoreColor }}
          >
            {value}
          </motion.span>
          <span className={`${size >= 75 ? 'text-[11px]' : 'text-[9px]'} text-[#94a3b8] font-bold`}>
            {size >= 75 ? `out of ${max}` : `/${max}`}
          </span>
        </div>
      </div>

      {/* Label below the ring */}
      {label && (
        <span className={`${labelFontSize} font-bold uppercase text-[#94a3b8] tracking-wider mt-1`}>
          {label}
        </span>
      )}
    </div>
  )
}

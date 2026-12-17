import React from 'react'
import { motion } from 'framer-motion'

interface ProgressBarProps {
  value: number
  color?: string
  height?: number
  className?: string
  gradient?: boolean
}

export function ProgressBar({
  value,
  color = '#8142ee',
  height = 8,
  className = '',
  gradient = false,
}: ProgressBarProps) {
  const bgStyle = gradient
    ? {
        background: 'linear-gradient(135deg, #8142ee, #a855f7)',
      }
    : {
        background: color,
      }
  return (
    <div
      className={`w-full rounded-full overflow-hidden ${className}`}
      style={{
        height,
        background: 'var(--rule)',
      }}
    >
      <motion.div
        className="h-full rounded-full"
        style={bgStyle}
        initial={{
          width: 0,
        }}
        animate={{
          width: `${value}%`,
        }}
        transition={{
          duration: 0.8,
          ease: 'easeOut',
        }}
      />
    </div>
  )
}

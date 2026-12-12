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
  color = '#3b82f6',
  height = 8,
  className = '',
  gradient = false,
}: ProgressBarProps) {
  const bgStyle = gradient
    ? {
        background: 'linear-gradient(135deg, #3b82f6, #a855f7)',
      }
    : {
        background: color,
      }
  return (
    <div
      className={`w-full rounded-full overflow-hidden ${className}`}
      style={{
        height,
        background: '#f1f5f9',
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

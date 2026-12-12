"use client"

import { useState, useRef, useEffect } from "react"
import { cn } from "@/lib/utils"

export function MiniChart({ data = [] }) {
  const [hoveredIndex, setHoveredIndex] = useState(null)
  const [displayValue, setDisplayValue] = useState(null)
  const [isHovering, setIsHovering] = useState(false)
  const containerRef = useRef(null)

  const defaultData = [
    { label: "Mon", value: 0 },
    { label: "Tue", value: 0 },
    { label: "Wed", value: 0 },
    { label: "Thu", value: 0 },
    { label: "Fri", value: 0 },
    { label: "Sat", value: 0 },
    { label: "Sun", value: 0 },
  ]

  const chartData = data && data.length > 0 ? data : defaultData
  const maxValue = Math.max(...chartData.map((d) => d.value), 1)

  useEffect(() => {
    if (hoveredIndex !== null && chartData[hoveredIndex]) {
      setDisplayValue(chartData[hoveredIndex].value)
    }
  }, [hoveredIndex, chartData])

  const handleContainerEnter = () => setIsHovering(true)
  const handleContainerLeave = () => {
    setIsHovering(false)
    setHoveredIndex(null)
    setTimeout(() => {
      setDisplayValue(null)
    }, 150)
  }

  return (
    <div
      ref={containerRef}
      onMouseEnter={handleContainerEnter}
      onMouseLeave={handleContainerLeave}
      className="group relative w-full p-5 rounded-2xl bg-slate-500/[0.02] border border-slate-500/[0.06] dark:bg-white/[0.01] dark:border-white/[0.04] backdrop-blur-sm transition-all duration-500 hover:bg-slate-500/[0.04] dark:hover:bg-white/[0.02] hover:border-slate-500/[0.1] dark:hover:border-white/[0.08] flex flex-col gap-4"
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-xs font-bold text-slate-400 dark:text-slate-500 tracking-wide uppercase">Weekly Activity</span>
        </div>
        <div className="relative h-7 flex items-center">
          <span
            className={cn(
              "text-lg font-black tabular-nums transition-all duration-300 ease-out",
              isHovering && displayValue !== null ? "opacity-100 text-slate-900 dark:text-white" : "opacity-50 text-slate-400 dark:text-slate-500",
            )}
          >
            {displayValue !== null ? displayValue : ""}
            <span
              className={cn(
                "text-xs font-normal text-slate-400 dark:text-slate-500 ml-0.5 transition-opacity duration-300",
                displayValue !== null ? "opacity-100" : "opacity-0",
              )}
            >
              %
            </span>
          </span>
        </div>
      </div>

      {/* Chart */}
      <div className="flex items-end gap-2 h-24">
        {chartData.map((item, index) => {
          const heightPx = (item.value / maxValue) * 96
          const isHovered = hoveredIndex === index
          const isAnyHovered = hoveredIndex !== null
          const isNeighbor = hoveredIndex !== null && (index === hoveredIndex - 1 || index === hoveredIndex + 1)

          return (
            <div
              key={item.label}
              className="relative flex-1 flex flex-col items-center justify-end h-full"
              onMouseEnter={() => setHoveredIndex(index)}
            >
              {/* Bar */}
              <div
                className={cn(
                  "w-full rounded-full cursor-pointer transition-all duration-300 ease-out origin-bottom",
                  isHovered
                    ? "bg-slate-900 dark:bg-white"
                    : isNeighbor
                      ? "bg-slate-900/30 dark:bg-white/30"
                      : isAnyHovered
                        ? "bg-slate-900/10 dark:bg-white/10"
                        : "bg-slate-900/20 dark:bg-white/20 group-hover:bg-slate-900/25 dark:group-hover:bg-white/25",
                )}
                style={{
                  height: `${heightPx}px`,
                  transform: isHovered ? "scaleX(1.15) scaleY(1.02)" : isNeighbor ? "scaleX(1.05)" : "scaleX(1)",
                }}
              />

              {/* Label */}
              <span
                className={cn(
                  "text-[10px] font-bold mt-2 transition-all duration-300",
                  isHovered ? "text-slate-900 dark:text-white" : "text-slate-400/60 dark:text-slate-500/60",
                )}
              >
                {item.label.charAt(0)}
              </span>

              {/* Tooltip */}
              <div
                className={cn(
                  "absolute -top-8 left-1/2 -translate-x-1/2 px-2 py-1 rounded-md bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold transition-all duration-200 whitespace-nowrap",
                  isHovered ? "opacity-100 translate-y-0" : "opacity-0 translate-y-1 pointer-events-none",
                )}
              >
                {item.value}%
              </div>
            </div>
          )
        })}
      </div>

      {/* Subtle glow effect on hover */}
      <div className="absolute inset-0 rounded-2xl bg-gradient-to-b from-slate-500/[0.01] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />
    </div>
  )
}

import React from 'react';
import { motion } from 'framer-motion';
import { BoxIcon } from 'lucide-react';
export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: BoxIcon;
}
interface SegmentedControlProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
}
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel
}: SegmentedControlProps<T>) {
  return (
    <div
      className="flex p-1 bg-slate-50/80 border border-slate-200/60 rounded-xl"
      role="radiogroup"
      aria-label={ariaLabel}>
      
      {options.map((option) => {
        const isActive = value === option.value;
        const Icon = option.icon;
        return (
          <button
            key={option.value}
            role="radio"
            aria-checked={isActive}
            onClick={() => onChange(option.value)}
            className={`
              relative flex-1 flex items-center justify-center gap-2 py-2.5 px-3 text-sm font-medium rounded-lg transition-colors
              ${isActive ? 'text-indigo-700' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100/50'}
            `}>
            
            {isActive &&
            <motion.div
              layoutId={`segment-active-${ariaLabel}`}
              className="absolute inset-0 bg-indigo-50 rounded-lg shadow-[0_1px_3px_rgba(0,0,0,0.02)] border border-indigo-100/50"
              initial={false}
              transition={{
                type: 'spring',
                stiffness: 500,
                damping: 35
              }} />

            }
            <span className="relative z-10 flex items-center gap-2">
              {Icon &&
              <Icon
                className={`w-4 h-4 ${isActive ? 'text-indigo-600' : 'text-slate-400'}`} />

              }
              {option.label}
            </span>
          </button>);

      })}
    </div>);

}
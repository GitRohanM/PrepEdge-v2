'use client';
import { motion } from 'framer-motion';

/**
 * SegmentedControl — pill-style radio group with animated indicator.
 *
 * @param {{ value: string, label: string, icon?: import('react').ReactNode }[]} options
 * @param {string}   value      currently-selected value
 * @param {(v:string)=>void} onChange
 * @param {string}   [ariaLabel]
 * @param {string}   [layoutId]  unique layoutId prefix (defaults to ariaLabel)
 */
export default function SegmentedControl({ options, value, onChange, ariaLabel, layoutId }) {
  const id = layoutId || ariaLabel || 'seg';

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className="inline-flex w-full rounded-xl bg-slate-100 dark:bg-slate-800/60 p-1 gap-1"
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.value)}
            className={`
              relative flex-1 flex items-center justify-center gap-1 sm:gap-1.5
              px-2 py-2 sm:px-3 sm:py-2.5 rounded-lg text-xs sm:text-sm font-semibold
              transition-colors duration-200 cursor-pointer
              ${active
                ? 'text-indigo-700 dark:text-indigo-300'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
              }
            `}
          >
            {active && (
              <motion.span
                layoutId={`${id}-indicator`}
                className="absolute inset-0 rounded-lg bg-white dark:bg-slate-700 shadow-sm"
                transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              />
            )}
            <span className="relative z-10 flex items-center gap-1 sm:gap-1.5">
              {opt.icon && <span className="hidden sm:flex w-4 h-4 items-center justify-center shrink-0">{opt.icon}</span>}
              {opt.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

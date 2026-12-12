'use client';

import * as React from 'react';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { CircleCheck } from 'lucide-react';
import { cn } from '@/lib/utils';

export function ProgressIndicator({
  step: controlledStep,
  isExpanded: controlledIsExpanded,
  onContinue,
  onBack,
  className,
  hideButtons = false,
}) {
  const [localStep, setLocalStep] = useState(1);
  const [localIsExpanded, setLocalIsExpanded] = useState(true);

  const isControlled = controlledStep !== undefined;
  const currentStep = isControlled ? controlledStep : localStep;
  const currentExpanded = controlledIsExpanded !== undefined ? controlledIsExpanded : localIsExpanded;

  const handleContinue = () => {
    if (onContinue) {
      onContinue();
    } else {
      if (localStep < 3) {
        setLocalStep(localStep + 1);
        setLocalIsExpanded(false);
      }
    }
  };

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      if (localStep === 2) {
        setLocalIsExpanded(true);
      }
      if (localStep > 1) {
        setLocalStep(localStep - 1);
      }
    }
  };

  return (
    <div className={cn("flex flex-col items-center justify-center gap-6", className)}>
      {/* Pills/Dots Container */}
      <div className="flex items-center gap-6 relative px-5 py-3.5 rounded-full bg-slate-100/80 dark:bg-slate-900/60 border border-slate-200/50 dark:border-slate-800/40 backdrop-blur-md shadow-sm">
        {[1, 2, 3].map((dot) => (
          <div
            key={dot}
            className={cn(
              "w-2.5 h-2.5 rounded-full relative z-10 transition-colors duration-300",
              dot <= currentStep ? "bg-white" : "bg-slate-300 dark:bg-slate-700"
            )}
          />
        ))}

        {/* Green progress overlay */}
        <motion.div
          initial={{ width: '16px', x: 0 }}
          animate={{
            width: currentStep === 1 ? '20px' : currentStep === 2 ? '56px' : '92px',
            x: 0
          }}
          className="absolute left-[15px] top-1/2 -translate-y-1/2 h-4.5 bg-emerald-500 rounded-full"
          transition={{
            type: "spring",
            stiffness: 300,
            damping: 22,
            mass: 0.8,
            bounce: 0.2,
            duration: 0.6
          }}
        />
      </div>

      {/* Buttons container (only visible if not hidden) */}
      {!hideButtons && (
        <div className="w-full max-w-xs">
          <motion.div
            className="flex items-center gap-1.5"
            animate={{
              justifyContent: currentExpanded ? 'stretch' : 'space-between'
            }}
          >
            {!currentExpanded && (
              <motion.button
                initial={{ opacity: 0, width: 0, scale: 0.8 }}
                animate={{ opacity: 1, width: "64px", scale: 1 }}
                transition={{
                  type: "spring",
                  stiffness: 400,
                  damping: 16,
                  mass: 0.8,
                  bounce: 0.2,
                  duration: 0.6,
                  opacity: { duration: 0.2 }
                }}
                onClick={handleBack}
                className="px-4 py-2.5 text-slate-700 dark:text-slate-200 flex items-center justify-center bg-slate-100 hover:bg-slate-200/70 border border-slate-200/50 dark:bg-slate-900 dark:hover:bg-slate-800/80 dark:border-slate-800 font-bold rounded-full transition-all w-16 text-xs cursor-pointer select-none active:scale-95"
              >
                Back
              </motion.button>
            )}
            <motion.button
              onClick={handleContinue}
              animate={{
                flex: currentExpanded ? 1 : 'inherit',
              }}
              className={cn(
                "px-4 py-2.5 rounded-full text-white bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-700 font-bold transition-all w-48 text-xs cursor-pointer select-none active:scale-95 shadow-md shadow-blue-500/10",
                !currentExpanded && 'w-36'
              )}
            >
              <div className="flex items-center justify-center gap-1.5">
                {currentStep === 3 && (
                  <motion.div
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{
                      type: "spring",
                      stiffness: 500,
                      damping: 15,
                      mass: 0.5,
                      bounce: 0.4
                    }}
                  >
                    <CircleCheck size={14} className="stroke-[2.5]" />
                  </motion.div>
                )}
                <span>{currentStep === 3 ? 'Finish' : 'Continue'}</span>
              </div>
            </motion.button>
          </motion.div>
        </div>
      )}
    </div>
  );
}
export default ProgressIndicator;

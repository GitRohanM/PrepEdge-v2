import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Clock, X, ArrowRight } from 'lucide-react';
export function ResumeBanner() {
  const [isVisible, setIsVisible] = useState(true);
  if (!isVisible) return null;
  return (
    <AnimatePresence>
      <motion.div
        initial={{
          opacity: 0,
          y: -10,
          height: 0
        }}
        animate={{
          opacity: 1,
          y: 0,
          height: 'auto'
        }}
        exit={{
          opacity: 0,
          y: -10,
          height: 0
        }}
        className="overflow-hidden mb-8">
        
        <div className="relative flex items-center justify-between p-4 bg-amber-50/80 border border-amber-200/60 rounded-2xl shadow-sm border-l-4 border-l-amber-400 backdrop-blur-sm">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-amber-100/80 rounded-lg text-amber-700 mt-0.5">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-amber-900">
                Resume previous session?
              </h3>
              <p className="text-sm text-amber-700/80 mt-0.5">
                Frontend Developer · 1/5 questions completed
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-amber-700 hover:bg-amber-100/80 rounded-lg transition-colors">
              Resume
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <div className="w-px h-4 bg-amber-200/60"></div>
            <button
              onClick={() => setIsVisible(false)}
              className="p-1.5 text-amber-600/60 hover:text-amber-800 hover:bg-amber-100/50 rounded-md transition-colors"
              aria-label="Dismiss">
              
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>);

}
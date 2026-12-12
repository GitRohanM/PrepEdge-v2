import React from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, ArrowRight, Sparkles, Clock, Target } from 'lucide-react';
import { Hero3D } from './Hero3D';
interface SummaryCardProps {
  role: string;
  type: string;
  difficulty: string;
  count: number;
  mode: string;
  onStart: () => void;
}
export function SummaryCard({
  role,
  type,
  difficulty,
  count,
  mode,
  onStart
}: SummaryCardProps) {
  const estimatedMinutes = count * 2;
  return (
    <div className="sticky top-24 flex flex-col bg-white/80 backdrop-blur-xl rounded-3xl border border-indigo-50 shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden">
      <Hero3D />

      <div className="p-6 border-b border-indigo-50/50 bg-white/40">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-indigo-50/80 text-indigo-700 text-xs font-semibold uppercase tracking-wider mb-4 border border-indigo-100/50">
          <Sparkles className="w-3.5 h-3.5" />
          Session Preview
        </div>

        <h3 className="text-xl font-semibold text-slate-900 mb-2">{role}</h3>

        <p className="text-slate-500 text-sm leading-relaxed">
          A focused mock interview designed to test your readiness for{' '}
          {role.toLowerCase()} roles.
        </p>
      </div>

      <div className="p-6 flex-1 flex flex-col gap-6">
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">
              Format
            </span>
            <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
              <Target className="w-4 h-4 text-indigo-400" />
              <motion.span
                key={type}
                initial={{
                  opacity: 0,
                  y: 5
                }}
                animate={{
                  opacity: 1,
                  y: 0
                }}>
                
                {type}
              </motion.span>
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">
              Est. Time
            </span>
            <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
              <Clock className="w-4 h-4 text-indigo-400" />
              <motion.span
                key={estimatedMinutes}
                initial={{
                  opacity: 0,
                  y: 5
                }}
                animate={{
                  opacity: 1,
                  y: 0
                }}>
                
                ~{estimatedMinutes} min
              </motion.span>
            </div>
          </div>
        </div>

        <div className="bg-slate-50/80 rounded-2xl p-5 border border-slate-100/80">
          <h4 className="text-xs font-semibold text-slate-900 uppercase tracking-wider mb-4">
            Session Details
          </h4>
          <ul className="space-y-3">
            <li className="flex items-start gap-3 text-sm text-slate-600">
              <CheckCircle2 className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
              <span>
                <motion.span
                  key={count}
                  className="font-medium text-slate-900"
                  initial={{
                    opacity: 0
                  }}
                  animate={{
                    opacity: 1
                  }}>
                  
                  {count}
                </motion.span>{' '}
                <motion.span
                  key={difficulty}
                  initial={{
                    opacity: 0
                  }}
                  animate={{
                    opacity: 1
                  }}>
                  
                  {difficulty.toLowerCase()}
                </motion.span>{' '}
                questions
              </span>
            </li>
            <li className="flex items-start gap-3 text-sm text-slate-600">
              <CheckCircle2 className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
              <span>
                Answering via{' '}
                <motion.span
                  key={mode}
                  className="font-medium text-slate-900"
                  initial={{
                    opacity: 0
                  }}
                  animate={{
                    opacity: 1
                  }}>
                  
                  {mode.toLowerCase()}
                </motion.span>
              </span>
            </li>
            <li className="flex items-start gap-3 text-sm text-slate-600">
              <CheckCircle2 className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
              <span>Structured scorecard evaluation at the end</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="p-6 pt-0 mt-auto">
        <button
          onClick={onStart}
          className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white py-3.5 px-4 rounded-xl font-medium transition-all active:scale-[0.98] shadow-sm shadow-indigo-200">
          
          Start New Interview
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>);

}
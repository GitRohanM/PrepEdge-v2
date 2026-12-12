'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export function FlowButton({ text = "Modern Button", href, className, ...props }) {
  const buttonContent = (
    <span className="group relative inline-flex items-center gap-2 overflow-hidden rounded-full border border-slate-300 dark:border-slate-800 bg-transparent px-8 py-3 text-sm font-semibold text-slate-800 dark:text-slate-200 cursor-pointer transition-all duration-[600ms] ease-[cubic-bezier(0.23,1,0.32,1)] hover:border-transparent hover:text-white dark:hover:text-slate-950 active:scale-[0.95] select-none">
      {/* Left arrow (arr-2) */}
      <ArrowRight 
        className="absolute w-4 h-4 left-[-25%] stroke-slate-800 dark:stroke-slate-200 fill-none z-[9] group-hover:left-4 group-hover:stroke-white dark:group-hover:stroke-slate-950 transition-all duration-[800ms] ease-[cubic-bezier(0.34,1.56,0.64,1)]" 
      />

      {/* Text */}
      <span className="relative z-[1] -translate-x-3 group-hover:translate-x-3 transition-all duration-[800ms] ease-out">
        {text}
      </span>

      {/* Circle Background expanding on hover */}
      <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 bg-gradient-to-r from-blue-600 to-violet-600 dark:bg-gradient-to-r dark:from-white dark:to-slate-100 rounded-full opacity-0 group-hover:w-[260px] group-hover:h-[260px] group-hover:opacity-100 transition-all duration-[800ms] ease-[cubic-bezier(0.19,1,0.22,1)]"></span>

      {/* Right arrow (arr-1) */}
      <ArrowRight 
        className="absolute w-4 h-4 right-4 stroke-slate-800 dark:stroke-slate-200 fill-none z-[9] group-hover:right-[-25%] group-hover:stroke-white dark:group-hover:stroke-slate-950 transition-all duration-[800ms] ease-[cubic-bezier(0.34,1.56,0.64,1)]" 
      />
    </span>
  );

  if (href) {
    return (
      <Link href={href} className={cn("inline-block", className)}>
        {buttonContent}
      </Link>
    );
  }

  return (
    <button className={cn("bg-transparent border-0 p-0 outline-none", className)} {...props}>
      {buttonContent}
    </button>
  );
}

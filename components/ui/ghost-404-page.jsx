'use client';

import * as React from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { FlowButton } from './flow-button';
import { Sparkles } from 'lucide-react';

const containerVariants = {
  hidden: { 
    opacity: 0,
    y: 30
  },
  visible: { 
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.7,
      ease: [0.43, 0.13, 0.23, 0.96],
      delayChildren: 0.1,
      staggerChildren: 0.1
    }
  }
};

const itemVariants = {
  hidden: { 
    opacity: 0,
    y: 20
  },
  visible: { 
    opacity: 1, 
    y: 0,
    transition: {
      duration: 0.6,
      ease: [0.43, 0.13, 0.23, 0.96]
    }
  }
};

const numberVariants = {
  hidden: (direction) => ({
    opacity: 0,
    x: direction * 40,
    y: 15,
    rotate: direction * 5
  }),
  visible: {
    opacity: 1,
    x: 0,
    y: 0,
    rotate: 0,
    transition: {
      duration: 0.8,
      ease: [0.43, 0.13, 0.23, 0.96]
    }
  }
};

const ghostVariants = {
  hidden: { 
    scale: 0.8,
    opacity: 0,
    y: 15,
    rotate: -5
  },
  visible: { 
    scale: 1,
    opacity: 1,
    y: 0,
    rotate: 0,
    transition: {
      duration: 0.6,
      ease: [0.43, 0.13, 0.23, 0.96]
    }
  },
  hover: {
    scale: 1.1,
    y: -10,
    rotate: [0, -5, 5, -5, 0],
    transition: {
      duration: 0.8,
      ease: "easeInOut",
      rotate: {
        duration: 2,
        ease: "linear",
        repeat: Infinity,
        repeatType: "reverse"
      }
    }
  },
  floating: {
    y: [-5, 5],
    transition: {
      y: {
        duration: 2,
        ease: "easeInOut",
        repeat: Infinity,
        repeatType: "reverse"
      }
    }
  }
};

export function GhostNotFound() {
  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 px-4 overflow-hidden transition-colors duration-300">
      
      {/* Background Dot Grid */}
      <div className="absolute inset-0 bg-[radial-gradient(rgba(59,130,246,0.08)_1px,transparent_1px)] dark:bg-[radial-gradient(rgba(168,85,247,0.1)_1px,transparent_1px)] bg-[size:32px_32px] pointer-events-none" />
      
      {/* Background Ambient Orbs */}
      <div className="absolute top-[-10%] right-[-5%] w-[350px] md:w-[500px] h-[350px] md:h-[500px] rounded-full bg-radial-gradient from-blue-500/10 dark:from-blue-500/5 to-transparent pointer-events-none blur-3xl" />
      <div className="absolute bottom-[-10%] left-[-5%] w-[300px] md:w-[450px] h-[300px] md:h-[450px] rounded-full bg-radial-gradient from-violet-500/10 dark:from-violet-500/5 to-transparent pointer-events-none blur-3xl" />

      {/* Header Logo */}
      <div className="absolute top-8 left-1/2 -translate-x-1/2 z-10">
        <Link href="/" className="inline-flex items-center gap-2.5 text-decoration-none">
          <img
            src="/logo-active.png?v=21"
            alt="PrepEdge Logo"
            className="w-[38px] h-[38px] object-contain flex-shrink-0 translate-y-[-2px] logo-dark-fix transition-all duration-300"
          />
          <span className="font-extrabold text-xl text-slate-900 dark:text-slate-100 tracking-[-0.045em]">
            Prep<span className="bg-gradient-to-r from-blue-600 to-violet-600 dark:from-blue-400 dark:to-violet-400 bg-clip-text text-transparent">Edge</span>
          </span>
        </Link>
      </div>

      {/* Main Content */}
      <AnimatePresence mode="wait">
        <motion.div 
          className="text-center relative z-10 max-w-lg mt-12"
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          exit="hidden"
        >
          {/* Animated 404 Ghost Visual */}
          <div className="flex items-center justify-center gap-4 md:gap-8 mb-6 md:mb-8 select-none">
            <motion.span 
              className="text-[90px] md:text-[140px] font-black text-slate-900/10 dark:text-slate-100/10 tracking-tighter"
              variants={numberVariants}
              custom={-1}
            >
              4
            </motion.span>
            
            <motion.div
              variants={ghostVariants}
              whileHover="hover"
              animate={["visible", "floating"]}
              className="relative cursor-pointer filter drop-shadow-[0_20px_50px_rgba(59,130,246,0.15)] dark:drop-shadow-[0_20px_50px_rgba(168,85,247,0.2)]"
            >
              <img
                src="https://xubohuah.github.io/xubohua.top/Group.png"
                alt="Ghost"
                width={130}
                height={130}
                className="w-[90px] h-[90px] md:w-[130px] md:h-[130px] object-contain"
                draggable="false"
              />
            </motion.div>
            
            <motion.span 
              className="text-[90px] md:text-[140px] font-black text-slate-900/10 dark:text-slate-100/10 tracking-tighter"
              variants={numberVariants}
              custom={1}
            >
              4
            </motion.span>
          </div>
          
          {/* Heading */}
          <motion.h1 
            className="text-3xl md:text-5xl font-black text-slate-800 dark:text-slate-100 mb-4 md:mb-6 tracking-tight"
            variants={itemVariants}
          >
            Boo! Page missing!
          </motion.h1>
          
          {/* Description */}
          <motion.p 
            className="text-base md:text-lg text-slate-600 dark:text-slate-400 mb-8 md:mb-12 max-w-sm mx-auto leading-relaxed"
            variants={itemVariants}
          >
            Whoops! This page must be a ghost — it&apos;s vanished into thin air!
          </motion.p>

          {/* Navigation Buttons */}
          <motion.div 
            className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-6"
            variants={itemVariants}
          >
            <FlowButton 
              text="Go Home" 
              href="/"
            />
            <FlowButton 
              text="Dashboard" 
              href="/dashboard"
            />
          </motion.div>

          {/* Optional Easter Egg */}
          <motion.div 
            className="mt-12 text-xs md:text-sm text-slate-400 dark:text-slate-600 select-none hover:text-slate-600 dark:hover:text-slate-400 transition-colors"
            variants={itemVariants}
            whileHover={{ scale: 1.02 }}
          >
            Don&apos;t be scared, the ghost is friendly. 👻
          </motion.div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

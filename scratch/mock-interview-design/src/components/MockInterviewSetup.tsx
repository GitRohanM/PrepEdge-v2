import React, { useState, Children } from 'react';
import { motion } from 'framer-motion';
import {
  Code,
  MessageCircle,
  Shuffle,
  Leaf,
  Flame,
  Zap,
  Keyboard,
  Mic,
  ChevronDown } from
'lucide-react';
import { ResumeBanner } from './ResumeBanner';
import { SegmentedControl } from './SegmentedControl';
import { SummaryCard } from './SummaryCard';
const ROLES = [
'Frontend Engineer',
'Backend Engineer',
'Full-Stack Engineer',
'Product Manager',
'Data Scientist',
'Product Designer'];

export function MockInterviewSetup() {
  const [role, setRole] = useState(ROLES[0]);
  const [type, setType] = useState<'Technical' | 'Behavioural' | 'Mixed'>(
    'Technical'
  );
  const [difficulty, setDifficulty] = useState<
    'Easy' | 'Medium' | 'Hard' | 'Mixed'>(
    'Easy');
  const [count, setCount] = useState(5);
  const [mode, setMode] = useState<'Type Answer' | 'Voice + Type'>(
    'Type Answer'
  );
  const containerVariants = {
    hidden: {
      opacity: 0
    },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };
  const itemVariants = {
    hidden: {
      opacity: 0,
      y: 10
    },
    show: {
      opacity: 1,
      y: 0,
      transition: {
        type: 'spring',
        stiffness: 300,
        damping: 24
      }
    }
  };
  return (
    <div className="relative min-h-full">
      {/* Pastel Haze Background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-indigo-200/30 rounded-full blur-[120px]" />
        <div className="absolute top-[20%] right-[-5%] w-[40%] h-[40%] bg-purple-200/30 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-10%] left-[20%] w-[35%] h-[35%] bg-pink-200/20 rounded-full blur-[120px]" />
        <div className="absolute top-[40%] left-[40%] w-[30%] h-[30%] bg-sky-200/30 rounded-full blur-[120px]" />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-6 py-10 lg:py-12">
        <div className="mb-10 lg:mb-12">
          <h1 className="font-display text-4xl md:text-5xl font-medium text-slate-900 tracking-tight mb-3">
            Mock Interview
          </h1>
          <p className="text-slate-500 text-lg">
            Configure your session · AI-generated or curated questions ·
            Structured scorecard
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left Column: Form */}
          <div className="lg:col-span-7 xl:col-span-8">
            <ResumeBanner />

            <motion.div
              variants={containerVariants}
              initial="hidden"
              animate="show"
              className="bg-white/80 backdrop-blur-xl border border-white/50 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-3xl p-6 sm:p-8 space-y-10">
              
              {/* Target Role */}
              <motion.section variants={itemVariants} className="space-y-3">
                <label
                  htmlFor="role-select"
                  className="block text-xs font-bold text-slate-400 uppercase tracking-wider">
                  
                  Target Role
                </label>
                <div className="relative">
                  <select
                    id="role-select"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="w-full appearance-none bg-slate-50/50 border border-slate-200/60 text-slate-900 text-base rounded-xl px-4 py-3.5 pr-10 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-shadow shadow-sm cursor-pointer">
                    
                    {ROLES.map((r) =>
                    <option key={r} value={r}>
                        {r}
                      </option>
                    )}
                  </select>
                  <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 pointer-events-none" />
                </div>
              </motion.section>

              {/* Question Type */}
              <motion.section variants={itemVariants} className="space-y-3">
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Question Type
                </label>
                <SegmentedControl
                  ariaLabel="Question Type"
                  value={type}
                  onChange={setType}
                  options={[
                  {
                    value: 'Technical',
                    label: 'Technical',
                    icon: Code
                  },
                  {
                    value: 'Behavioural',
                    label: 'Behavioural',
                    icon: MessageCircle
                  },
                  {
                    value: 'Mixed',
                    label: 'Mixed',
                    icon: Shuffle
                  }]
                  } />
                
              </motion.section>

              {/* Difficulty */}
              <motion.section variants={itemVariants} className="space-y-3">
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Difficulty
                </label>
                <SegmentedControl
                  ariaLabel="Difficulty"
                  value={difficulty}
                  onChange={setDifficulty}
                  options={[
                  {
                    value: 'Easy',
                    label: 'Easy',
                    icon: Leaf
                  },
                  {
                    value: 'Medium',
                    label: 'Medium',
                    icon: Flame
                  },
                  {
                    value: 'Hard',
                    label: 'Hard',
                    icon: Zap
                  },
                  {
                    value: 'Mixed',
                    label: 'Mixed',
                    icon: Shuffle
                  }]
                  } />
                
              </motion.section>

              {/* Questions Count */}
              <motion.section variants={itemVariants} className="space-y-4">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="count-slider"
                    className="block text-xs font-bold text-slate-400 uppercase tracking-wider">
                    
                    Questions Count
                  </label>
                  <div className="flex items-baseline gap-1">
                    <motion.span
                      key={count}
                      initial={{
                        opacity: 0,
                        y: -10
                      }}
                      animate={{
                        opacity: 1,
                        y: 0
                      }}
                      className="text-2xl font-bold text-indigo-600 font-display">
                      
                      {count}
                    </motion.span>
                    <span className="text-sm text-slate-500 font-medium">
                      questions
                    </span>
                  </div>
                </div>

                <div className="relative pt-2 pb-6">
                  <input
                    id="count-slider"
                    type="range"
                    min="1"
                    max="20"
                    value={count}
                    onChange={(e) => setCount(parseInt(e.target.value))}
                    className="relative z-10" />
                  
                  <div className="absolute top-6 left-0 right-0 flex justify-between px-1 text-[10px] font-bold text-slate-400">
                    <span>1</span>
                    <span>5</span>
                    <span>10</span>
                    <span>15</span>
                    <span>20</span>
                  </div>
                </div>
              </motion.section>

              {/* Answer Mode */}
              <motion.section variants={itemVariants} className="space-y-3">
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Answer Mode
                </label>
                <SegmentedControl
                  ariaLabel="Answer Mode"
                  value={mode}
                  onChange={setMode}
                  options={[
                  {
                    value: 'Type Answer',
                    label: 'Type Answer',
                    icon: Keyboard
                  },
                  {
                    value: 'Voice + Type',
                    label: 'Voice + Type',
                    icon: Mic
                  }]
                  } />
                
              </motion.section>

              <motion.div variants={itemVariants} className="pt-2">
                <div className="bg-indigo-50/50 border border-indigo-100/50 rounded-2xl p-4 text-sm text-indigo-800/80 leading-relaxed">
                  Questions are customized based on the role. You will receive a
                  structured dashboard evaluation once complete.
                </div>
              </motion.div>
            </motion.div>
          </div>

          {/* Right Column: Summary Card */}
          <div className="lg:col-span-5 xl:col-span-4">
            <SummaryCard
              role={role}
              type={type}
              difficulty={difficulty}
              count={count}
              mode={mode}
              onStart={() => console.log('Starting interview...')} />
            
          </div>
        </div>
      </div>
    </div>);

}
"use client";

import { useState } from "react";
import { Upload, Brain, MessagesSquare, LineChart, CheckCircle2, Bot, Play, Sparkles } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const steps = [
  {
    icon: Upload,
    title: "Share experience",
    desc: "Drop in your CV and the role you're targeting. PrepEdge tailors everything to you.",
  },
  {
    icon: Brain,
    title: "Optimize resume",
    desc: "We generate company-specific questions, weak-spot drills, and a personalized roadmap.",
  },
  {
    icon: MessagesSquare,
    title: "Practice with AI",
    desc: "Speak or type through realistic mocks across behavioral, system design, and technical rounds.",
  },
  {
    icon: LineChart,
    title: "Get hired/insights",
    desc: "Scored on clarity, depth, and tone — with tactical fixes you can apply in the next round.",
  },
];

/* ── MOCKUPS FOR EACH STEP ── */

function ShareExperienceMockup() {
  return (
    <div className="flex flex-col h-full gap-5">
      {/* Top simulated bar */}
      <div className="flex items-center justify-between border-b border-slate-200/50 dark:border-white/5 pb-3">
        <div className="flex items-center gap-2">
          <div className="h-3 w-3 rounded-full bg-rose-500/80" />
          <div className="h-3 w-3 rounded-full bg-amber-500/80" />
          <div className="h-3 w-3 rounded-full bg-emerald-500/80" />
          <span className="ml-2 text-xs font-mono text-slate-400 dark:text-zinc-500">profile_parser.py</span>
        </div>
        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-500/10 text-blue-500 dark:text-blue-400 border border-blue-500/20">
          Ready
        </span>
      </div>

      {/* Main body */}
      <div className="flex flex-col gap-4">
        {/* Upload Status Card */}
        <div className="p-4 rounded-2xl bg-white/60 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/5 flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center shrink-0">
              <Upload className="h-5 w-5" />
            </div>
            <div className="flex flex-col text-left">
              <span className="text-sm font-semibold text-slate-800 dark:text-zinc-200">resume_john_doe.pdf</span>
              <span className="text-xs text-slate-400 dark:text-zinc-500">142 KB • Uploaded</span>
            </div>
          </div>
          <span className="text-[11px] font-bold text-emerald-500 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20 flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-ping" />
            100% Parsed
          </span>
        </div>

        {/* AI Extraction Panel */}
        <div className="p-5 rounded-2xl bg-slate-50/50 dark:bg-white/[0.01] border border-slate-200/50 dark:border-white/5 flex flex-col gap-3 text-left">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">Extracted metadata</span>
            <span className="text-[10px] font-bold bg-violet-500/10 text-violet-500 px-2 py-0.5 rounded">LLaMA 3.3</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-0.5 p-2.5 rounded-xl bg-white/40 dark:bg-white/[0.02] border border-slate-200/30 dark:border-white/[0.02]">
              <span className="text-[10px] text-slate-400 dark:text-zinc-500 uppercase font-semibold">Target Role</span>
              <span className="text-xs font-semibold text-slate-800 dark:text-zinc-200 truncate">Staff Engineer</span>
            </div>
            <div className="flex flex-col gap-0.5 p-2.5 rounded-xl bg-white/40 dark:bg-white/[0.02] border border-slate-200/30 dark:border-white/[0.02]">
              <span className="text-[10px] text-slate-400 dark:text-zinc-500 uppercase font-semibold">Target Company</span>
              <span className="text-xs font-semibold text-slate-800 dark:text-zinc-200">Stripe</span>
            </div>
            <div className="flex flex-col gap-0.5 p-2.5 rounded-xl bg-white/40 dark:bg-white/[0.02] border border-slate-200/30 dark:border-white/[0.02]">
              <span className="text-[10px] text-slate-400 dark:text-zinc-500 uppercase font-semibold">Core Stack</span>
              <span className="text-xs font-semibold text-slate-800 dark:text-zinc-200 truncate">React • Node • Go • Kafka</span>
            </div>
            <div className="flex flex-col gap-0.5 p-2.5 rounded-xl bg-white/40 dark:bg-white/[0.02] border border-slate-200/30 dark:border-white/[0.02]">
              <span className="text-[10px] text-slate-400 dark:text-zinc-500 uppercase font-semibold">Focus Areas</span>
              <span className="text-xs font-semibold text-rose-500 dark:text-rose-400 truncate">Scale, Low-Latency</span>
            </div>
          </div>
        </div>
      </div>

      {/* Suggestion prompt info */}
      <div className="mt-auto p-3 rounded-xl bg-blue-500/5 dark:bg-blue-500/[0.02] border border-blue-500/10 text-left flex items-start gap-2.5">
        <Sparkles className="h-4 w-4 text-blue-500 shrink-0 mt-0.5" />
        <p className="text-[11px] leading-normal text-slate-600 dark:text-zinc-400">
          PrepEdge detected resume gaps in <span className="font-semibold text-blue-500 dark:text-blue-400">Distributed Event Streaming</span>. Custom practice sessions will heavily feature Kafka/concurrency queries.
        </p>
      </div>
    </div>
  );
}

function OptimizeResumeMockup() {
  return (
    <div className="flex flex-col h-full gap-4">
      {/* Top simulated bar */}
      <div className="flex items-center justify-between border-b border-slate-200/50 dark:border-white/5 pb-3">
        <div className="flex items-center gap-2">
          <div className="h-3 w-3 rounded-full bg-rose-500/80" />
          <div className="h-3 w-3 rounded-full bg-amber-500/80" />
          <div className="h-3 w-3 rounded-full bg-emerald-500/80" />
          <span className="ml-2 text-xs font-mono text-slate-400 dark:text-zinc-500">resume_enhancer.jsx</span>
        </div>
        <span className="text-[10px] font-bold bg-emerald-500/10 text-emerald-500 px-2 py-0.5 rounded border border-emerald-500/20">
          Impact Score +32%
        </span>
      </div>

      {/* Main body */}
      <div className="flex flex-col gap-3.5 text-left">
        {/* Before */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-rose-500 flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
            Before (Weak Bullet)
          </span>
          <div className="p-3.5 rounded-xl bg-rose-500/5 dark:bg-rose-500/[0.02] border border-rose-500/10 text-xs text-slate-500 dark:text-zinc-400 line-through decoration-rose-500/30">
            &quot;I was responsible for maintaining the database and doing some query optimizations to prevent system crashes.&quot;
          </div>
        </div>

        {/* After */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-500 flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            PrepEdge AI Enhanced (High Impact)
          </span>
          <div className="p-4 rounded-xl bg-emerald-500/5 dark:bg-emerald-500/[0.02] border border-emerald-500/20 text-xs font-medium text-slate-800 dark:text-zinc-200 shadow-sm relative overflow-hidden group">
            <div className="absolute top-0 right-0 h-16 w-16 bg-emerald-500/10 blur-xl rounded-full" />
            &quot;Architected a PostgreSQL sharding strategy across <span className="text-emerald-500 dark:text-emerald-400 font-bold">5 nodes</span>, reducing P99 query latency by <span className="text-emerald-500 dark:text-emerald-400 font-bold">45%</span> (220ms to 120ms) and scaling throughput to <span className="text-emerald-500 dark:text-emerald-400 font-bold">15,000 QPS</span>.&quot;
          </div>
        </div>
      </div>

      {/* Analysis Details */}
      <div className="mt-auto grid grid-cols-3 gap-2">
        <div className="p-2 rounded-xl bg-slate-50/50 dark:bg-white/[0.02] border border-slate-200/50 dark:border-white/5 text-center">
          <span className="block text-[9px] text-slate-400 dark:text-zinc-500 uppercase font-semibold">Action Verb</span>
          <span className="text-xs font-bold text-slate-800 dark:text-zinc-200">Strong</span>
        </div>
        <div className="p-2 rounded-xl bg-slate-50/50 dark:bg-white/[0.02] border border-slate-200/50 dark:border-white/5 text-center">
          <span className="block text-[9px] text-slate-400 dark:text-zinc-500 uppercase font-semibold">Metrics</span>
          <span className="text-xs font-bold text-emerald-500">2 Included</span>
        </div>
        <div className="p-2 rounded-xl bg-slate-50/50 dark:bg-white/[0.02] border border-slate-200/50 dark:border-white/5 text-center">
          <span className="block text-[9px] text-slate-400 dark:text-zinc-500 uppercase font-semibold">Depth Score</span>
          <span className="text-xs font-bold text-violet-500">10/10</span>
        </div>
      </div>
    </div>
  );
}

function PracticeMockup() {
  return (
    <div className="flex flex-col h-full gap-4">
      {/* Top simulated bar */}
      <div className="flex items-center justify-between border-b border-slate-200/50 dark:border-white/5 pb-3">
        <div className="flex items-center gap-2">
          <div className="h-3 w-3 rounded-full bg-rose-500/80" />
          <div className="h-3 w-3 rounded-full bg-amber-500/80" />
          <div className="h-3 w-3 rounded-full bg-emerald-500/80" />
          <span className="ml-2 text-xs font-mono text-slate-400 dark:text-zinc-500">ai_coach_session.go</span>
        </div>
        {/* Waveform animation */}
        <div className="flex items-center gap-0.5">
          <span className="h-3 w-[2px] bg-red-500 rounded-full animate-pulse" />
          <span className="h-4.5 w-[2px] bg-red-500 rounded-full animate-pulse" style={{ animationDelay: "0.1s" }} />
          <span className="h-6 w-[2px] bg-red-500 rounded-full animate-pulse" style={{ animationDelay: "0.2s" }} />
          <span className="h-3 w-[2px] bg-red-500 rounded-full animate-pulse" style={{ animationDelay: "0.3s" }} />
          <span className="ml-2 text-[10px] font-bold text-red-500 uppercase tracking-widest">Rec Session</span>
        </div>
      </div>

      {/* Chat messages */}
      <div className="flex flex-col gap-3.5 text-left max-h-[220px] overflow-y-auto pr-1">
        {/* Interviewer */}
        <div className="flex items-start gap-2.5">
          <div className="h-7 w-7 rounded-lg bg-blue-500/10 text-blue-500 flex items-center justify-center shrink-0">
            <span className="text-[10px] font-bold">AI</span>
          </div>
          <div className="p-3 rounded-2xl rounded-tl-none bg-blue-500/5 dark:bg-blue-500/[0.02] border border-blue-500/10 text-[11px] text-slate-700 dark:text-zinc-300 max-w-[85%] leading-relaxed">
            &quot;Design a rate limiter for a public API. How would you handle a distributed environment with low latency requirements?&quot;
          </div>
        </div>

        {/* User response */}
        <div className="flex items-start gap-2.5 justify-end">
          <div className="p-3 rounded-2xl rounded-tr-none bg-slate-100 dark:bg-white/5 border border-slate-200/50 dark:border-white/5 text-[11px] text-slate-700 dark:text-zinc-300 max-w-[85%] leading-relaxed">
            &quot;I&apos;d use Redis for token storage. To handle concurrency, I&apos;d implement the Token Bucket algorithm using Lua scripting to prevent race conditions...&quot;
          </div>
          <div className="h-7 w-7 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0">
            <span className="text-[10px] font-bold">You</span>
          </div>
        </div>

        {/* AI Live Feedback */}
        <div className="flex items-start gap-2.5">
          <div className="h-7 w-7 rounded-lg bg-violet-500/10 text-violet-500 flex items-center justify-center shrink-0">
            <span className="text-[10px] font-bold">💡</span>
          </div>
          <div className="p-3 rounded-2xl rounded-tl-none bg-violet-500/5 dark:bg-violet-500/[0.02] border border-violet-500/20 text-[11px] text-slate-700 dark:text-zinc-300 max-w-[85%] leading-relaxed shadow-sm">
            <span className="font-bold text-violet-500 dark:text-violet-400 block mb-0.5">Live Feedback</span>
            &quot;Excellent choice of Token Bucket + Lua. Mention Sliding Window Log as a comparison for high accuracy requirements.&quot;
          </div>
        </div>
      </div>

      {/* Floating Audio Interface */}
      <div className="mt-auto p-2.5 rounded-xl bg-slate-50/50 dark:bg-white/[0.01] border border-slate-200/50 dark:border-white/5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="h-3 w-3 rounded-full bg-blue-500 animate-pulse" />
          <span className="text-[10px] font-semibold text-slate-500 dark:text-zinc-400">Microphone connected</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-slate-300 dark:bg-zinc-700" />
          <span className="h-1.5 w-1.5 rounded-full bg-slate-300 dark:bg-zinc-700" />
          <span className="h-1.5 w-1.5 rounded-full bg-blue-500 animate-ping" />
          <span className="text-[10px] font-semibold text-blue-500">Speaking...</span>
        </div>
      </div>
    </div>
  );
}

function InsightsMockup() {
  return (
    <div className="flex flex-col h-full gap-4">
      {/* Top simulated bar */}
      <div className="flex items-center justify-between border-b border-slate-200/50 dark:border-white/5 pb-3">
        <div className="flex items-center gap-2">
          <div className="h-3 w-3 rounded-full bg-rose-500/80" />
          <div className="h-3 w-3 rounded-full bg-amber-500/80" />
          <div className="h-3 w-3 rounded-full bg-emerald-500/80" />
          <span className="ml-2 text-xs font-mono text-slate-400 dark:text-zinc-500">performance_report.json</span>
        </div>
        <span className="text-[10px] font-bold bg-emerald-500/10 text-emerald-500 px-2 py-0.5 rounded border border-emerald-500/20">
          Strong Hire
        </span>
      </div>

      {/* Main body: Score + Metrics */}
      <div className="grid grid-cols-12 gap-4 items-center">
        {/* Overall Score */}
        <div className="col-span-5 flex flex-col items-center justify-center p-3 rounded-2xl bg-blue-500/5 dark:bg-blue-500/[0.02] border border-blue-500/10 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-tr from-blue-500/5 to-violet-500/5 pointer-events-none" />
          <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">Overall Score</span>
          <div className="text-4xl font-extrabold bg-gradient-to-r from-blue-500 to-violet-500 bg-clip-text text-transparent">
            88%
          </div>
          <span className="text-[9px] text-slate-400 dark:text-zinc-500 mt-1">Top 5% of Candidates</span>
        </div>

        {/* Score Breakdown Bars */}
        <div className="col-span-7 flex flex-col gap-2.5 text-left">
          {/* Item 1 */}
          <div className="flex flex-col gap-0.5">
            <div className="flex justify-between text-[10px] font-semibold text-slate-600 dark:text-zinc-300">
              <span>System Design Depth</span>
              <span className="text-blue-500 font-bold">92%</span>
            </div>
            <div className="h-1.5 w-full bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden">
              <div className="h-full bg-blue-500 rounded-full" style={{ width: "92%" }} />
            </div>
          </div>
          {/* Item 2 */}
          <div className="flex flex-col gap-0.5">
            <div className="flex justify-between text-[10px] font-semibold text-slate-600 dark:text-zinc-300">
              <span>Coding & Cleanliness</span>
              <span className="text-violet-500 font-bold">90%</span>
            </div>
            <div className="h-1.5 w-full bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden">
              <div className="h-full bg-violet-500 rounded-full" style={{ width: "90%" }} />
            </div>
          </div>
          {/* Item 3 */}
          <div className="flex flex-col gap-0.5">
            <div className="flex justify-between text-[10px] font-semibold text-slate-600 dark:text-zinc-300">
              <span>Communication & Tone</span>
              <span className="text-amber-500 font-bold">84%</span>
            </div>
            <div className="h-1.5 w-full bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden">
              <div className="h-full bg-amber-500 rounded-full" style={{ width: "84%" }} />
            </div>
          </div>
        </div>
      </div>

      {/* Key Takeaways */}
      <div className="mt-auto flex flex-col gap-2 text-left bg-slate-50/50 dark:bg-white/[0.01] border border-slate-200/50 dark:border-white/5 p-3 rounded-xl">
        <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">Key Takeaway</span>
        <p className="text-[11px] leading-relaxed text-slate-600 dark:text-zinc-400">
          🚀 <span className="font-semibold text-slate-800 dark:text-zinc-200">Recommendation:</span> Your system design scale argument is strong enough to pass the Google L5 bar. Reduce speaking speed by 10% during early architectural setups.
        </p>
      </div>
    </div>
  );
}

const mockupComponents = [
  <ShareExperienceMockup key="step-1" />,
  <OptimizeResumeMockup key="step-2" />,
  <PracticeMockup key="step-3" />,
  <InsightsMockup key="step-4" />
];

export function HowItWorks() {
  const [activeStep, setActiveStep] = useState(0);

  return (
    <section id="how-it-works" className="relative flex flex-col justify-center py-20 sm:py-28 overflow-hidden selection:bg-blue-100 selection:text-blue-900 dark:selection:bg-violet-950/30 dark:selection:text-violet-200">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        
        {/* Section Header */}
        <div className="mx-auto max-w-2xl text-center mb-16 sm:mb-20">
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-brand animate-badge-float">
            How it works
          </div>
          <h2 className="mt-3 text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            From upload to offer in <span className="text-gradient">four steps</span>.
          </h2>
          <p className="mt-3 sm:mt-4 text-sm sm:text-base text-slate-500 dark:text-zinc-400 max-w-lg mx-auto">
            A guided path from your first practice question to the recruiter call.
          </p>
        </div>

        {/* ─── DESKTOP DYNAMIC GRID (lg only) ─── */}
        <div className="hidden lg:grid lg:grid-cols-12 lg:gap-12 xl:gap-16 items-start relative mt-12">
          
          {/* Left panel: Timeline list */}
          <div className="lg:col-span-5 flex flex-col gap-6 py-2 relative">
            {/* Timeline track background line */}
            <div
              aria-hidden
              className="absolute left-7 top-8 bottom-8 w-[2px] bg-slate-100 dark:bg-zinc-900"
            />
            {/* Timeline progress line */}
            <div
              aria-hidden
              className="absolute left-7 top-8 w-[2px] bg-gradient-to-b from-blue-500 to-violet-500 transition-all duration-500"
              style={{
                height: `${(activeStep / (steps.length - 1)) * 82}%`,
                maxHeight: "82%"
              }}
            />

            {steps.map((s, i) => {
              const Icon = s.icon;
              const isActive = activeStep === i;
              return (
                <button
                  key={s.title}
                  type="button"
                  onMouseEnter={() => setActiveStep(i)}
                  onClick={() => setActiveStep(i)}
                  className={`group relative flex items-start gap-6 p-4 rounded-3xl transition-all duration-300 text-left focus:outline-none ${
                    isActive 
                      ? "bg-white/60 dark:bg-[#0f172a]/40 border border-slate-200/50 dark:border-white/[0.08] shadow-[0_4px_20px_rgba(59,130,246,0.03)]" 
                      : "border border-transparent hover:bg-slate-50/50 dark:hover:bg-white/[0.02]"
                  }`}
                >
                  {/* Step Number Circle */}
                  <div
                    className={`relative z-10 shrink-0 h-10 w-10 sm:h-12 sm:w-12 rounded-2xl flex items-center justify-center border font-bold text-sm sm:text-base transition-all duration-300 ${
                      isActive
                        ? "bg-gradient-to-br from-blue-500 to-violet-600 text-white border-transparent shadow-[0_0_20px_rgba(59,130,246,0.35)] scale-110"
                        : "bg-white dark:bg-slate-900 border-slate-200 dark:border-white/10 text-slate-400 dark:text-zinc-500 group-hover:border-slate-300 dark:group-hover:border-zinc-700"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    <span className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-slate-900 dark:bg-white text-[9px] font-extrabold text-white dark:text-slate-900 shadow-sm border border-slate-200 dark:border-white/10">
                      {i + 1}
                    </span>
                  </div>

                  {/* Content */}
                  <div className="flex flex-col">
                    <h3
                      className={`text-base sm:text-lg font-bold transition-colors duration-300 ${
                        isActive
                          ? "text-slate-900 dark:text-white"
                          : "text-slate-600 dark:text-zinc-400 group-hover:text-slate-900 dark:group-hover:text-white"
                      }`}
                    >
                      {s.title}
                    </h3>
                    <p
                      className={`mt-1.5 text-xs sm:text-sm leading-relaxed transition-colors duration-300 ${
                        isActive
                          ? "text-slate-600 dark:text-zinc-300 font-medium"
                          : "text-slate-400 dark:text-zinc-500"
                      }`}
                    >
                      {s.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right panel: Sticky mockup view */}
          <div className="lg:col-span-7 sticky top-28 flex items-center justify-center">
            {/* Ambient Background Glow behind Card */}
            <div className="absolute -inset-4 rounded-[40px] bg-gradient-to-tr from-blue-500/10 to-violet-500/10 blur-3xl opacity-100 transition-all duration-700 pointer-events-none" />

            <div className="w-full max-w-[600px] glass-mesh-card p-6 md:p-8 min-h-[400px] flex flex-col justify-between overflow-hidden relative shadow-2xl">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeStep}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.35, ease: "easeOut" }}
                  className="w-full h-full flex flex-col justify-between flex-1"
                >
                  {mockupComponents[activeStep]}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

        </div>

        {/* ─── MOBILE TIMELINE (block below lg) ─── */}
        <div className="block lg:hidden mt-8 space-y-12">
          {steps.map((s, i) => {
            const Icon = s.icon;
            return (
              <div key={s.title} className="flex flex-col gap-5">
                {/* Step Header */}
                <div className="flex items-start gap-4">
                  <div className="shrink-0 h-10 w-10 rounded-2xl bg-gradient-to-br from-blue-500 to-violet-600 text-white flex items-center justify-center font-bold text-sm shadow-[0_0_15px_rgba(59,130,246,0.25)] relative">
                    <Icon className="h-4.5 w-4.5" />
                    <span className="absolute -right-1.5 -top-1.5 grid h-4.5 w-4.5 place-items-center rounded-full bg-slate-900 dark:bg-white text-[8px] font-extrabold text-white dark:text-slate-900 shadow-sm border border-slate-200 dark:border-white/10">
                      {i + 1}
                    </span>
                  </div>
                  <div className="flex flex-col text-left">
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      {s.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">
                      {s.desc}
                    </p>
                  </div>
                </div>

                {/* Inline Mockup for Mobile */}
                <div className="glass-mesh-card p-5 min-h-[320px] flex flex-col justify-between overflow-hidden relative shadow-lg">
                  {mockupComponents[i]}
                </div>
              </div>
            );
          })}
        </div>

      </div>
    </section>
  );
}

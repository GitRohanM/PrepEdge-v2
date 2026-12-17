'use client';
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { handleUpgradeRequired } from '@/lib/handle-upgrade-required';
import { Button } from '@/components/ui/button';
import { Badge }  from '@/components/ui/badge';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Target, Sparkles, RefreshCw, Calendar, Layers, Database,
  Cpu, Terminal, BarChart2, Brain, ChevronRight, HelpCircle
} from 'lucide-react';

const PRESET_ROLES = [
  { id: 'frontend', name: 'Frontend Engineer', desc: 'Focuses on UI, React/Next.js, browser API, state, layout & styling.', Icon: Layers, color: '#3b82f6' },
  { id: 'backend', name: 'Backend Engineer', desc: 'Focuses on server architecture, database modeling, REST APIs & scalability.', Icon: Database, color: '#10b981' },
  { id: 'fullstack', name: 'Full Stack Developer', desc: 'Comprehensive track covering both client application and server layers.', Icon: Cpu, color: '#6366f1' },
  { id: 'devops', name: 'DevOps Engineer', desc: 'Focuses on CI/CD pipelines, Docker, Kubernetes, cloud systems & infrastructure.', Icon: Terminal, color: '#f59e0b' },
  { id: 'datascientist', name: 'Data Scientist', desc: 'Focuses on data engineering, analytical models, statistics & Python frameworks.', Icon: BarChart2, color: '#a855f7' },
  { id: 'aiml', name: 'AI/ML Engineer', desc: 'Focuses on neural networks, LLM integrations, model tuning & optimization.', Icon: Brain, color: '#ec4899' },
];

export default function StudyPlanPage() {
  const router = useRouter();
  const [plan, setPlan]               = useState(null);
  const [loading, setLoading]         = useState(false);
  const [initialChecking, setInitialChecking] = useState(true);
  const [error, setError]             = useState(null);
  const [hasSessions, setHasSessions] = useState(false);
  const [userRole, setUserRole]       = useState('Software Developer');

  // Selector specific state
  const [showSelector, setShowSelector] = useState(false);
  const [selectedRoleType, setSelectedRoleType] = useState('fullstack'); // preset id or 'custom'
  const [customRoleInput, setCustomRoleInput] = useState('');

  const checkEligibility = useCallback(async () => {
    setInitialChecking(true);
    setError('');
    try {
      const res = await fetch('/api/users/study-plan?checkOnly=true', { credentials: 'include' });
      const data = await res.json();

      if (handleUpgradeRequired(res, data, router)) {
        setError('Study plans are a Pro+ feature. Upgrade to unlock personalised AI-generated plans.');
        setInitialChecking(false);
        return;
      }

      if (data.success) {
        setHasSessions(data.hasSessions);
        setUserRole(data.currentRole);

        if (!data.hasSessions) {
          setError('Complete at least 1 interview session to generate your study plan.');
        } else if (data.hasPlan && data.plan) {
          setPlan(data.plan);
          setShowSelector(false);
        } else {
          // Has sessions but no plan generated yet -> prompt role selector
          setShowSelector(true);
          // Pre-match existing user role to preset if possible
          const matched = PRESET_ROLES.find(r => r.name.toLowerCase() === data.currentRole.toLowerCase());
          if (matched) {
            setSelectedRoleType(matched.id);
          } else {
            setSelectedRoleType('custom');
            setCustomRoleInput(data.currentRole);
          }
        }
      } else {
        setError(data.message || 'Failed to load user eligibility.');
      }
    } catch {
      setError('Failed to load study plan state. Please try again.');
    }
    setInitialChecking(false);
  }, [router]);

  useEffect(() => {
    checkEligibility();
  }, [checkEligibility]);

  const generatePlan = async (chosenRole) => {
    setLoading(true);
    setError('');
    setShowSelector(false);
    try {
      const res = await fetch(`/api/users/study-plan?role=${encodeURIComponent(chosenRole)}`, { credentials: 'include' });
      const data = await res.json();

      if (handleUpgradeRequired(res, data, router)) {
        setError('Study plans are a Pro+ feature. Upgrade to unlock personalised AI-generated plans.');
        setLoading(false);
        return;
      }

      if (data.success && data.plan) {
        setPlan(data.plan);
        setUserRole(chosenRole);
      } else {
        setError(data.message || 'Failed to generate study plan.');
      }
    } catch {
      setError('Could not generate plan. Please verify connection and retry.');
    }
    setLoading(false);
  };

  const handleGenerateClick = () => {
    let finalRole = '';
    if (selectedRoleType === 'custom') {
      finalRole = customRoleInput.trim() || 'Software Developer';
    } else {
      const presetObj = PRESET_ROLES.find(r => r.id === selectedRoleType);
      finalRole = presetObj ? presetObj.name : 'Software Developer';
    }
    generatePlan(finalRole);
  };

  const handleRegenerateClick = () => {
    // Show role selector with currently active role
    const matched = PRESET_ROLES.find(r => r.name.toLowerCase() === userRole.toLowerCase());
    if (matched) {
      setSelectedRoleType(matched.id);
    } else {
      setSelectedRoleType('custom');
      setCustomRoleInput(userRole);
    }
    setShowSelector(true);
    setPlan(null); // Hide plan temporarily to render selector
  };

  const dayColors = [
    'bg-blue-500/5 dark:bg-[rgba(59,130,246,0.04)] border-blue-200/40 dark:border-blue-900/20',
    'bg-teal-500/5 dark:bg-[rgba(20,184,166,0.04)] border-teal-200/40 dark:border-teal-900/20',
    'bg-amber-500/5 dark:bg-[rgba(245,158,11,0.04)] border-amber-200/40 dark:border-amber-900/20',
    'bg-purple-500/5 dark:bg-[rgba(168,85,247,0.04)] border-purple-200/40 dark:border-purple-900/20'
  ];
  const dayText = ['text-[#3b82f6]', 'text-teal-600 dark:text-teal-400', 'text-amber-600 dark:text-amber-400', 'text-[#a855f7]'];

  const getResourceUrl = (name) => {
    if (name.startsWith('http')) return name;
    const n = name.toLowerCase();

    // Specific popular developer docs & links
    if (n.includes('prepedge mock interview') || n.includes('mock interview')) return '/dashboard/interview';
    if (n.includes('mdn docs') || n.includes('mdn web') || n.includes('developer.mozilla')) return 'https://developer.mozilla.org';
    if (n.includes('freecodecamp')) return 'https://www.freecodecamp.org';
    if (n.includes('system design primer') || n.includes('donnemartin')) return 'https://github.com/donnemartin/system-design-primer';
    if (n.includes('leetcode')) return 'https://leetcode.com';
    if (n.includes('hackerrank')) return 'https://www.hackerrank.com';
    
    // AI / Data Science / NLP
    if (n.includes('nltk')) return 'https://www.nltk.org';
    if (n.includes('spacy') || n.includes('spa-cy')) return 'https://spacy.io';
    if (n.includes('scikit-learn') || n.includes('scikit learn') || n.includes('sklearn')) return 'https://scikit-learn.org';
    if (n.includes('tensorflow')) return 'https://www.tensorflow.org';
    if (n.includes('pytorch')) return 'https://pytorch.org';
    if (n.includes('pandas')) return 'https://pandas.pydata.org';
    if (n.includes('numpy')) return 'https://numpy.org';
    if (n.includes('nlp scratch') || n.includes('collobert')) return 'https://arxiv.org/abs/1103.0398';
    if (n.includes('huggingface') || n.includes('hugging face')) return 'https://huggingface.co';

    // Frontend
    if (n.includes('react docs') || n === 'react') return 'https://react.dev';
    if (n.includes('next.js') || n.includes('nextjs')) return 'https://nextjs.org/docs';
    if (n.includes('tailwind')) return 'https://tailwindcss.com/docs';
    if (n.includes('typescript') || n.includes('ts docs')) return 'https://www.typescriptlang.org/docs';
    if (n.includes('vue.js') || n.includes('vuejs')) return 'https://vuejs.org';
    if (n.includes('angular')) return 'https://angular.io';
    if (n.includes('redux')) return 'https://redux.js.org';

    // Backend / Database
    if (n.includes('nodejs') || n.includes('node.js')) return 'https://nodejs.org/docs';
    if (n.includes('express.js') || n.includes('expressjs')) return 'https://expressjs.com';
    if (n.includes('mongodb') || n.includes('mongo db')) return 'https://www.mongodb.com/docs';
    if (n.includes('postgresql') || n.includes('postgres')) return 'https://www.postgresql.org/docs';
    if (n.includes('redis')) return 'https://redis.io/documentation';
    if (n.includes('prisma')) return 'https://www.prisma.io/docs';
    if (n.includes('sequelize')) return 'https://sequelize.org';
    if (n.includes('mongoose')) return 'https://mongoosejs.com/docs';

    // DevOps / Cloud
    if (n.includes('docker')) return 'https://docs.docker.com';
    if (n.includes('kubernetes') || n.includes('k8s')) return 'https://kubernetes.io/docs';
    if (n.includes('aws') || n.includes('amazon web services')) return 'https://docs.aws.amazon.com';
    if (n.includes('gcp') || n.includes('google cloud')) return 'https://cloud.google.com/docs';
    if (n.includes('azure')) return 'https://docs.microsoft.com/azure';
    if (n.includes('github') && !n.includes('system-design')) return 'https://github.com';
    if (n.includes('git doc') || n === 'git') return 'https://git-scm.com/doc';

    // General programming & standard docs
    if (n.includes('python')) return 'https://docs.python.org/3';
    if (n.includes('django')) return 'https://docs.djangoproject.com';
    if (n.includes('flask')) return 'https://flask.palletsprojects.com';
    if (n.includes('fastapi')) return 'https://fastapi.tiangolo.com';
    if (n.includes('graphql')) return 'https://graphql.org/learn';
    if (n.includes('jest')) return 'https://jestjs.io';
    if (n.includes('cypress')) return 'https://docs.cypress.io';
    if (n.includes('playwright')) return 'https://playwright.dev';

    // Dynamic Google I'm Feeling Lucky search fallback to directly navigate to respective docs
    return `https://www.google.com/search?btnI=1&q=${encodeURIComponent(name + ' documentation official')}`;
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight mb-1">
            AI Study Plan
          </h1>
          <p className="text-slate-500 text-sm">
            Personalised weekly plan generated by LangChain SequentialChain —
            analyses your weak areas from past sessions, then builds a targeted plan.
          </p>
        </div>

        {plan && !loading && (
          <button
            onClick={handleRegenerateClick}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-500/10 hover:bg-slate-500/15 border border-slate-200/60 dark:border-slate-800 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition-all select-none self-start shadow-sm"
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
            Regenerate Plan
          </button>
        )}
      </div>

      {initialChecking && (
        <div className="bento-card no-hover py-20 text-center space-y-3">
          <div className="flex justify-center">
            <div style={{ width: 40, height: 40, border: '3px solid rgba(59, 130, 246, 0.1)', borderTop: '3px solid #3b82f6', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
            <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
          </div>
          <div className="font-extrabold text-slate-800 dark:text-slate-100 mt-2">Checking session history...</div>
          <div className="text-sm text-slate-400 font-semibold">Retrieving mock interview data and saved cached plans</div>
        </div>
      )}

      {/* Role Selection Screen */}
      {showSelector && !initialChecking && !loading && (
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="bento-card no-hover p-6 md:p-8 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-slate-200 dark:border-slate-800 shadow-xl rounded-3xl"
        >
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 uppercase tracking-widest mb-4">
              <Sparkles className="w-3.5 h-3.5" /> Step 1: Target Role Selection
            </span>
            <h2 className="text-xl md:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              Select Your Target Engineering Role
            </h2>
            <p className="text-slate-500 dark:text-slate-400 text-sm mt-1.5 leading-relaxed font-semibold">
              LangChain will tailor your 7-day study roadmap exactly to your track. It analyzes performance gaps from your past sessions and adjusts resources to match this specific role.
            </p>
          </div>

          {/* Grid of Preset Roles */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-6">
            {PRESET_ROLES.map((role) => {
              const RoleIcon = role.Icon;
              const isSelected = selectedRoleType === role.id;
              return (
                <div
                  key={role.id}
                  onClick={() => setSelectedRoleType(role.id)}
                  style={{
                    borderColor: isSelected ? role.color : 'transparent',
                    boxShadow: isSelected ? `0 0 20px ${role.color}15` : 'none'
                  }}
                  className={`group relative rounded-2xl p-5 border cursor-pointer transition-all duration-300 ${
                    isSelected
                      ? 'bg-slate-500/5 dark:bg-slate-900 border-2 shadow-md'
                      : 'bg-slate-50/50 dark:bg-slate-950/40 border-slate-100 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-500/5'
                  }`}
                >
                  <div className="flex items-start gap-4">
                    <div
                      style={{
                        background: isSelected ? `${role.color}1a` : 'rgba(148,163,184,0.1)',
                        color: isSelected ? role.color : '#64748b'
                      }}
                      className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors group-hover:scale-105 duration-300"
                    >
                      <RoleIcon size={20} />
                    </div>
                    <div className="space-y-1">
                      <h4 className="font-extrabold text-sm text-slate-850 dark:text-slate-100 flex items-center gap-1.5">
                        {role.name}
                        {isSelected && <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: role.color }} />}
                      </h4>
                      <p className="text-xs text-slate-400 dark:text-slate-500 font-semibold leading-relaxed">
                        {role.desc}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Custom Track option */}
            <div
              onClick={() => setSelectedRoleType('custom')}
              style={{
                borderColor: selectedRoleType === 'custom' ? '#6366f1' : 'transparent',
                boxShadow: selectedRoleType === 'custom' ? '0 0 20px rgba(99,102,241,0.15)' : 'none'
              }}
              className={`group relative rounded-2xl p-5 border cursor-pointer transition-all duration-300 flex items-start gap-4 col-span-1 md:col-span-2 lg:col-span-3 ${
                selectedRoleType === 'custom'
                  ? 'bg-slate-500/5 dark:bg-slate-900 border-2 shadow-md'
                  : 'bg-slate-50/50 dark:bg-slate-950/40 border-slate-100 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-500/5'
              }`}
            >
              <div
                style={{
                  background: selectedRoleType === 'custom' ? 'rgba(99,102,241,0.15)' : 'rgba(148,163,184,0.1)',
                  color: selectedRoleType === 'custom' ? '#6366f1' : '#64748b'
                }}
                className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
              >
                <HelpCircle size={20} />
              </div>
              <div className="space-y-1 flex-1">
                <h4 className="font-extrabold text-sm text-slate-850 dark:text-slate-100">
                  Custom Engineering Track
                </h4>
                <p className="text-xs text-slate-400 dark:text-slate-500 font-semibold leading-relaxed mb-3">
                  Enter any specialized track (e.g. *iOS Developer*, *Security Architect*, *Solutions Consultant*) to generate an AI roadmap.
                </p>
                {selectedRoleType === 'custom' && (
                  <motion.div
                    initial={{ opacity: 0, y: -5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex flex-col sm:flex-row gap-2 mt-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="text"
                      placeholder="e.g. Embedded Firmware Engineer"
                      value={customRoleInput}
                      onChange={(e) => setCustomRoleInput(e.target.value)}
                      className="flex-1 max-w-sm h-9 px-3 rounded-lg border border-slate-200/60 dark:border-slate-800 bg-white dark:bg-slate-950 text-xs font-bold text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all placeholder:text-slate-400/80"
                    />
                  </motion.div>
                )}
              </div>
            </div>
          </div>

          {/* Action Trigger */}
          <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800 flex justify-end">
            <button
              onClick={handleGenerateClick}
              className="gradient-btn font-bold px-6 py-3 rounded-xl text-sm text-white shadow-lg shadow-blue-500/10 flex items-center gap-2 hover:scale-[1.01] transition-transform select-none"
            >
              Generate Target Study Plan <ChevronRight size={16} />
            </button>
          </div>
        </motion.div>
      )}

      {loading && (
        <div className="bento-card no-hover py-20 text-center space-y-4">
          <div className="flex justify-center">
            <div style={{ width: 44, height: 44, border: '3.5px solid rgba(59, 130, 246, 0.1)', borderTop: '3.5px solid #3b82f6', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
            <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
          </div>
          <div className="font-extrabold text-lg text-slate-800 dark:text-slate-100">Analysing Sessions & Weaknesses...</div>
          <div className="max-w-md mx-auto space-y-2.5">
            <div className="text-xs font-bold py-1 px-3.5 bg-blue-50 dark:bg-blue-950/20 border border-blue-100/30 dark:border-blue-900/30 text-blue-600 dark:text-blue-400 rounded-full inline-flex items-center gap-1.5">
              <RefreshCw size={11} className="animate-spin" /> SequentialChain Active
            </div>
            <p className="text-xs text-slate-400 font-semibold leading-relaxed">
              Step 1: Parsing your 5 most recent interview performance summaries to isolate vulnerable subjects...
              <br />
              Step 2: Instructing model chain to design a 7-day targeted focus guide, including direct learning URLs.
            </p>
          </div>
        </div>
      )}

      {error && !loading && !initialChecking && !showSelector && (
        <div className="bento-card no-hover py-16 text-center space-y-4">
          <div className="flex justify-center">
            <div className="w-16 h-16 rounded-full bg-slate-500/5 flex items-center justify-center">
              <svg width="28" height="28" fill="none" stroke="#94a3b8" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
            </div>
          </div>
          <h3 className="font-extrabold text-slate-800 dark:text-slate-200">No sessions yet</h3>
          <p className="text-slate-400 text-sm font-semibold max-w-sm mx-auto">{error}</p>
          {!error.includes('Upgrade') && (
            <Button onClick={() => router.push('/dashboard/interview')} className="font-bold rounded-xl px-5 h-11 gradient-btn text-white select-none shadow-md">
              Start a Mock Interview →
            </Button>
          )}
        </div>
      )}

      {plan && !loading && !initialChecking && !showSelector && (
        <div className="space-y-6">
          {plan.priorityTopics?.length > 0 && (
            <motion.div
              whileHover={{
                y: -6,
                scale: 1.015,
                borderColor: 'rgba(59, 130, 246, 0.7)',
                boxShadow: '0 20px 25px -5px rgba(59, 130, 246, 0.15), 0 8px 10px -6px rgba(59, 130, 246, 0.1)'
              }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="bento-card no-hover border border-blue-200/50 dark:border-slate-800 shadow-md bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl transition-all duration-300 p-6 rounded-2xl"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="font-extrabold text-slate-800 dark:text-slate-100 mb-1.5 flex items-center gap-1.5">
                    <Target className="w-4.5 h-4.5 text-blue-500" />
                    <span>Priority Topics For: <strong className="text-indigo-600 dark:text-indigo-400 font-extrabold">{userRole}</strong></span>
                  </h3>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {plan.priorityTopics.map((t, i) => (
                      <Badge key={i} variant="outline" className="text-xs py-1 px-3 bg-blue-100 text-blue-800 border border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900/50 font-bold">{t}</Badge>
                    ))}
                  </div>
                </div>

                {plan.estimatedReadyDate && (
                  <div className="sm:text-right flex-shrink-0">
                    <p className="text-xs text-slate-400 font-semibold mb-1 uppercase tracking-wider">Interview-Ready Goal</p>
                    <span className="text-xs sm:text-sm px-3.5 py-1.5 bg-blue-500/10 text-[#3b82f6] border border-blue-500/20 rounded-xl font-black whitespace-nowrap inline-block shadow-sm">{plan.estimatedReadyDate}</span>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          <div className="space-y-4">
            <h3 className="font-black text-slate-800 dark:text-slate-100 text-lg flex items-center gap-2 tracking-tight">
              <Calendar className="w-5 h-5 text-purple-500" />
              <span>Your 7-Day Plan</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
              {plan.weekPlan?.map((day, i) => (
                <motion.div
                  key={i}
                  whileHover={{ y: -2 }}
                  className={`border rounded-2xl p-5 backdrop-blur-md transition-all duration-300 flex flex-col justify-between ${dayColors[i % dayColors.length]}`}
                >
                  <div>
                    <div className="flex items-start justify-between mb-3.5">
                      <div>
                        <span className={`font-black text-xs uppercase tracking-wider ${dayText[i % dayText.length]}`}>{day.day}</span>
                        <h4 className="font-extrabold text-slate-905 dark:text-slate-100 text-base mt-0.5 tracking-tight">{day.focus}</h4>
                      </div>
                      <Badge variant="outline" className="text-[10px] font-bold rounded-full px-2 py-0.5 border-slate-200/60 dark:border-slate-800 whitespace-nowrap flex-shrink-0">{day.tasks?.length || 0} tasks</Badge>
                    </div>

                    <div className="space-y-2 mb-3">
                      {day.tasks?.map((task, j) => (
                        <div key={j} className="flex items-start gap-2.5">
                          <span className="w-5 h-5 rounded-full bg-white dark:bg-slate-900 border-2 flex items-center justify-center text-[10px] font-black flex-shrink-0 mt-0.5 shadow-sm"
                            style={{ borderColor: i%4===0?'#3b82f6':i%4===1?'#14b8a6':i%4===2?'#f59e0b':'#a855f7', color: i%4===0?'#3b82f6':i%4===1?'#14b8a6':i%4===2?'#f59e0b':'#a855f7' }}>
                            {j + 1}
                          </span>
                          <span className="text-sm text-slate-700 dark:text-slate-300 font-semibold">{task}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {day.resources?.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-current border-opacity-10">
                      <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2">Resources:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {day.resources.map((r, j) => (
                          <a
                            key={j}
                            href={getResourceUrl(r)}
                            target={getResourceUrl(r).startsWith('http') ? '_blank' : '_self'}
                            rel="noreferrer"
                            className="text-[11px] px-2.5 py-1 bg-white/60 hover:bg-white dark:bg-slate-900/50 dark:hover:bg-slate-800 rounded-lg border border-slate-200/50 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 font-bold transition-all flex items-center gap-1 cursor-pointer text-decoration-none max-w-full"
                            title={r}
                          >
                            <span className="truncate max-w-[170px] sm:max-w-[200px]">{r}</span>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </motion.div>
              ))}
            </div>
          </div>

          <div className="bento-card no-hover shadow-sm bg-slate-50/50 dark:bg-slate-900/10">
            <p className="text-xs text-slate-500 text-center font-medium leading-relaxed">
              Generated by <strong>LangChain SequentialChain</strong> — Chain 1 analysed your {' '}
              session history to find weak dimensions → Chain 2 built this personalised plan for <strong>{userRole}</strong>.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

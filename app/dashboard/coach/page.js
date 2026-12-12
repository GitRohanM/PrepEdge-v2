'use client';
import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { handleUpgradeRequired } from '@/lib/handle-upgrade-required';
import { Card } from '@/components/ui/PrepCard';
import { GradientButton } from '@/components/ui/GradientButton';
import { Pill } from '@/components/ui/Pill';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';
import { Sparkles, Trash2, Cpu, Bot, Send, Brain, Target, BookOpen, Clock, Activity, MessageSquare } from 'lucide-react';

const SUGGESTIONS = [
  'Explain useEffect',
  'Explain closures',
  'Explain JWT',
  'Explain event loop',
  'Explain Virtual DOM',
  'Explain system design',
  'Explain async await',
  'Explain STAR method',
];

export default function CoachPage() {
  const router = useRouter();
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: "Hi! I'm your PrepEdge AI Coach.\n\nJust say **\"Explain [topic]\"** and I'll give you a complete, code-included breakdown ready for interviews.\n\n**I can explain:** useState · useEffect · useMemo · useCallback · useRef · useContext · Virtual DOM · Closures · Event Loop · Promises · async/await · CORS · JWT · REST API · Node.js · MongoDB · SQL · System Design · Docker · Git · STAR Method · Salary Negotiation · Tell me about yourself\n\nWhat do you want to learn today?",
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [msgCount, setMsgCount] = useState(0);
  const bottomRef = useRef(null);

  const [feedback, setFeedback] = useState({
    communication: 8,
    confidence: 7,
    accuracy: 9,
    suggestions: [
      'Introduce yourself and state your primary expertise.',
      'Type any topic or ask a question to begin learning.',
      'Structure your questions or responses clearly.'
    ]
  });

  const [sessionStats, setSessionStats] = useState({
    topicsCovered: 0,
    coachingHours: 0.1,
    improvementRate: 0,
    focusAreas: ['Introduction']
  });

  // Client-Side Heuristic Analyzer
  useEffect(() => {
    const userMsgs = messages.filter(m => m.role === 'user');
    
    // Define technical topics mapping
    const topicDefinitions = [
      { name: 'React Hooks', keywords: ['usestate', 'useeffect', 'usememo', 'usecallback', 'useref', 'usecontext', 'hooks', 'state', 'prop'] },
      { name: 'Virtual DOM', keywords: ['virtual dom', 'reconciliation', 'fiber', 'dom'] },
      { name: 'JavaScript Closures', keywords: ['closure', 'lexical scope', 'scope'] },
      { name: 'Event Loop', keywords: ['event loop', 'call stack', 'microtask', 'macrotask', 'promise', 'promises'] },
      { name: 'Asynchronous JS', keywords: ['async', 'await', 'callback'] },
      { name: 'Web Security', keywords: ['jwt', 'cors', 'xss', 'csrf', 'authorization', 'token'] },
      { name: 'API Design', keywords: ['rest api', 'graphql', 'endpoints', 'http method'] },
      { name: 'System Design', keywords: ['system design', 'load balancer', 'cdn', 'scaling', 'microservices', 'caching', 'latency'] },
      { name: 'Databases', keywords: ['mongodb', 'sql', 'postgres', 'indexing', 'database'] },
      { name: 'STAR Method', keywords: ['star method', 'star format', 'situation', 'task', 'action', 'result'] },
      { name: 'DevOps & Git', keywords: ['docker', 'kubernetes', 'git', 'ci/cd', 'deployment'] }
    ];

    // Compute dynamic focus areas from the whole conversation history
    const matchedTopics = new Set();
    const conversationText = messages.map(m => m.content.toLowerCase()).join(' ');
    topicDefinitions.forEach(topic => {
      if (topic.keywords.some(kw => conversationText.includes(kw))) {
        matchedTopics.add(topic.name);
      }
    });

    const activeFocusAreas = Array.from(matchedTopics);
    const topicsCount = activeFocusAreas.length;

    // Calculate Coaching Hours (realistic active interaction time)
    // Starting at 0.1 hrs, adding 0.15 hrs (~9 mins) per question interaction
    const calculatedHours = 0.1 + (userMsgs.length * 0.15);

    if (userMsgs.length === 0) {
      setFeedback({
        communication: 8,
        confidence: 7,
        accuracy: 9,
        suggestions: [
          'Introduce yourself and state your primary expertise.',
          'Type any topic or ask a question to begin learning.',
          'Structure your questions or responses clearly.'
        ]
      });
      setSessionStats({
        topicsCovered: 0,
        coachingHours: 0.1,
        improvementRate: 0,
        focusAreas: ['Introduction']
      });
      return;
    }

    const lastMsg = userMsgs[userMsgs.length - 1].content;
    let comm = 6;
    let conf = 7;
    let acc = 5;
    const suggestions = [];

    const text = lastMsg.trim().toLowerCase();
    const length = text.length;

    // 1. Communication Heuristics
    if (length > 40) comm += 1;
    if (length > 120) comm += 1;
    if (length > 250) comm += 1;
    
    if (text.includes('- ') || text.includes('* ') || /\b\d+\.\s/.test(text) || text.includes('\n')) {
      comm += 1;
    }

    const transitions = ['specifically', 'for example', 'such as', 'consequently', 'result', 'therefore', 'furthermore', 'because', 'which led to'];
    let transCount = 0;
    transitions.forEach(word => {
      if (text.includes(word)) transCount++;
    });
    if (transCount > 0) comm += 1;

    const fillers = ['just', 'like', 'maybe', 'actually', 'basically', 'sort of', 'kind of', 'literally'];
    let fillerCount = 0;
    fillers.forEach(word => {
      const matches = text.match(new RegExp(`\\b${word}\\b`, 'g'));
      if (matches) fillerCount += matches.length;
    });
    if (fillerCount > 0) {
      comm -= Math.min(2, fillerCount);
      suggestions.push(`Reduce filler words like "${fillers.filter(w => text.includes(w)).slice(0, 2).join(', ')}" to sound more polished.`);
    }

    if (length < 30) {
      suggestions.push('Elaborate more on your answers to demonstrate deep understanding.');
    } else if (length > 400) {
      suggestions.push('Try to be more concise. Keep responses under 2-3 short paragraphs.');
    }

    // 2. Confidence Heuristics
    const weakPhrases = ['i think', 'probably', 'maybe', 'sorry', 'apologize', 'not sure', 'i guess', 'just'];
    let weakCount = 0;
    weakPhrases.forEach(phrase => {
      if (text.includes(phrase)) weakCount++;
    });
    if (weakCount > 0) {
      conf -= Math.min(3, weakCount);
      suggestions.push('Avoid tentative phrasing like "I think" or "maybe" to project authority.');
    }

    const strongVerbs = ['led', 'managed', 'designed', 'built', 'implemented', 'optimized', 'solved', 'drove', 'created', 'architected', 'spearheaded'];
    let strongCount = 0;
    strongVerbs.forEach(verb => {
      if (text.includes(verb)) strongCount++;
    });
    if (strongCount > 0) {
      conf += 1;
    }

    if (/\b\d+%\b|\b\d+\s*(?:percent|million|k|sec|ms|users|traffic|conversions)\b/.test(text)) {
      conf += 1;
    } else if (length > 100) {
      suggestions.push('Add quantitative results or metrics (e.g. "improved speed by 20%") to back up your claims.');
    }

    // 3. Technical Accuracy Heuristics
    const techTerms = [
      'useeffect', 'usestate', 'usememo', 'usecallback', 'useref', 'virtual dom', 'closure', 'event loop', 'promise', 'async', 'await', 
      'cors', 'jwt', 'rest api', 'graphql', 'mongodb', 'sql', 'index', 'latency', 'cache', 'docker', 'kubernetes', 'scaling', 'complexity', 
      'o(n)', 'big o', 'algorithm', 'system design', 'load balancer', 'cdn', 'redundancy', 'microservices', 'prop', 'state', 'hook'
    ];
    let techCount = 0;
    techTerms.forEach(term => {
      if (text.includes(term)) techCount++;
    });
    if (techCount > 0) {
      acc += Math.min(4, techCount);
    }
    
    if (text.includes('`') || text.includes('const ') || text.includes('function ') || text.includes('class ') || text.includes('import ')) {
      acc += 2;
    }

    if (techCount === 0 && length > 50) {
      suggestions.push('Incorporate specific technologies, protocols, or design patterns you used.');
    }

    const finalComm = Math.max(1, Math.min(10, comm));
    const finalConf = Math.max(1, Math.min(10, conf));
    const finalAcc = Math.max(1, Math.min(10, acc));

    if (finalComm >= 8 && finalConf >= 8 && finalAcc >= 8) {
      suggestions.push('Excellent answer structure! Your response contains good details, active verbs, and solid terminology.');
    }

    setFeedback({
      communication: finalComm,
      confidence: finalConf,
      accuracy: finalAcc,
      suggestions: suggestions.slice(0, 3)
    });

    // Compute dynamic improvement rate from the first user message
    const firstMsgText = userMsgs[0].content.trim().toLowerCase();
    let firstScore = 5.0;
    if (firstMsgText.length > 50) firstScore += 1.5;
    if (firstMsgText.length > 150) firstScore += 1.0;
    const techMatchesFirst = techTerms.filter(term => firstMsgText.includes(term)).length;
    firstScore += Math.min(2.5, techMatchesFirst * 0.8);
    firstScore = Math.min(10, firstScore);

    const latestScore = (finalComm + finalConf + finalAcc) / 3;
    const delta = latestScore - firstScore;
    const computedImprovement = firstScore > 0 ? Math.round((delta / firstScore) * 100) : 0;

    setSessionStats({
      topicsCovered: Math.max(1, topicsCount),
      coachingHours: calculatedHours,
      improvementRate: computedImprovement,
      focusAreas: activeFocusAreas.length > 0 ? activeFocusAreas.slice(0, 5) : ['General Tech', 'Interview Prep']
    });
  }, [messages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Load conversation history on mount
  useEffect(() => {
    let active = true;
    const fetchHistory = async () => {
      try {
        const res = await fetch('/api/users/coach', { credentials: 'include' });
        const data = await res.json();
        if (active && data.success && data.messages && data.messages.length > 0) {
          const formatted = data.messages.map(m => ({
            role: m.role,
            content: m.content
          }));
          setMessages(formatted);
          setMsgCount(formatted.filter(m => m.role === 'user').length);
        }
      } catch (err) {
        console.error('Failed to load coach conversation history:', err);
      }
    };
    fetchHistory();
    return () => { active = false; };
  }, []);

  const send = async (textToSubmit) => {
    const msg = (textToSubmit || input).trim();
    if (!msg || loading) return;
    setInput('');
    setLoading(true);

    setMessages(m => [...m, { role: 'user', content: msg }]);

    try {
      const res = await fetch('/api/users/coach', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: msg }),
      });
      const data = await res.json();
      if (handleUpgradeRequired(res, data, router)) {
        setLoading(false);
        return;
      }
      if (data.success) {
        setMessages(m => [...m, { role: 'assistant', content: data.reply }]);
        setMsgCount(c => c + 1);
      }
    } catch {
      setMessages(m => [...m, { role: 'assistant', content: 'Something went wrong. Please try again.' }]);
    }
    setLoading(false);
  };

  const clearMemory = async () => {
    await fetch('/api/users/coach', {
      method: 'POST', credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'clear', clearMemory: true }),
    });
    setMessages([{
      role: 'assistant',
      content: "Memory cleared! Starting a fresh conversation. What would you like to learn?",
    }]);
    setMsgCount(0);
  };

  const renderContent = (content) => {
    const parts = content.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={i}>{part.slice(2, -2)}</strong>;
      }
      if (part.includes('\n')) {
        return part.split('\n').map((line, j) => (
          <span key={`${i}-${j}`}>
            {line}
            {j < part.split('\n').length - 1 && <br />}
          </span>
        ));
      }
      return part;
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-4"
    >
      {/* Title Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-[28px] font-extrabold tracking-[-0.03em] text-[#0f172a] dark:text-white leading-tight">
              AI Study <span className="gradient-text">Coach</span>
            </h1>
            <Pill variant="purple">LangChain Memory</Pill>
          </div>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
            Remembers your conversation · Ask it to explain any topic in depth
            {msgCount > 0 && <span className="ml-2 text-blue-500 font-semibold">{msgCount} messages in memory</span>}
          </p>
        </div>

        <div className="flex gap-2 flex-wrap items-center">
          <Pill variant="success">Memory Active</Pill>
          {msgCount > 2 && (
            <button
              onClick={clearMemory}
              className="text-xs text-slate-400 hover:text-red-500 transition-colors flex items-center gap-1.5 px-3 py-2 rounded-xl hover:bg-red-50 dark:hover:bg-red-950/20 border border-transparent hover:border-red-100 dark:hover:border-red-900 font-bold"
            >
              <Trash2 size={13} />
              Clear Memory
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-12 gap-4">
        {/* Chat Panel */}
        <div className="col-span-12 lg:col-span-9 flex flex-col h-[500px] lg:h-[calc(100vh-180px)]">
          <Card className="flex-1 flex flex-col !p-0 overflow-hidden relative">
            {/* Header */}
            <div className="px-5 py-3.5 border-b flex items-center justify-between" style={{ borderColor: 'rgba(0,0,0,0.07)' }}>
              <div className="flex items-center gap-2.5">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center"
                  style={{ background: 'linear-gradient(135deg, #3b82f6, #a855f7)' }}
                >
                  <Bot size={18} className="text-white" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#0f172a] dark:text-slate-200">
                    PrepEdge AI Coach
                  </h3>
                  <span className="text-[11px] text-emerald-500 font-medium flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    Online
                  </span>
                </div>
              </div>
              <span className="text-[10px] text-[#94a3b8] font-bold uppercase tracking-wider flex items-center gap-1.5">
                <Cpu size={12} className="text-blue-500 animate-pulse" /> Live Session Console
              </span>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 bg-slate-50/10 dark:bg-slate-950/5">
              {messages.map((msg, i) => (
                <div key={i} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${msg.role === 'assistant' ? 'bg-indigo-50 dark:bg-slate-800' : ''}`}
                    style={msg.role === 'user' ? { background: 'linear-gradient(135deg, #3b82f6, #a855f7)' } : {}}
                  >
                    {msg.role === 'assistant' ? (
                      <Bot size={15} className="text-indigo-500 dark:text-indigo-400" />
                    ) : (
                      <span className="text-white text-[10px] font-bold">RM</span>
                    )}
                  </div>
                  <div
                    className={`max-w-[75%] px-4 py-3 rounded-2xl text-[13px] leading-relaxed font-semibold shadow-sm ${msg.role === 'user' ? 'bg-indigo-50 dark:bg-slate-800 text-[#0f172a] dark:text-slate-200 rounded-tr-md' : 'bg-[#f8fafc] dark:bg-slate-900/60 text-[#475569] dark:text-slate-400 rounded-tl-md border border-slate-100/50 dark:border-slate-850'}`}
                  >
                    {renderContent(msg.content)}
                  </div>
                </div>
              ))}
              
              {loading && (
                <div className="flex gap-3">
                  <div className="w-8 h-8 rounded-full bg-indigo-50 dark:bg-slate-800 flex items-center justify-center flex-shrink-0">
                    <Bot size={15} className="text-indigo-500 dark:text-indigo-400" />
                  </div>
                  <div className="bg-[#f8fafc] dark:bg-slate-900/60 rounded-2xl rounded-tl-md px-4 py-3 border border-slate-100/50 dark:border-slate-850">
                    <div className="flex gap-1.5 items-center h-4">
                      {[0, 1, 2].map(idx => (
                        <span key={idx} className="w-1.5 h-1.5 bg-[#3b82f6] rounded-full animate-bounce" style={{ animationDelay: `${idx * 0.15}s` }} />
                      ))}
                    </div>
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            {/* Suggested Topics Panel */}
            {messages.length <= 1 && (
              <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-850 bg-slate-50/20 dark:bg-slate-950/10">
                <p className="text-[10px] text-slate-400 dark:text-slate-500 mb-2 font-bold uppercase tracking-wider">Suggested Topics:</p>
                <div className="flex gap-1.5 flex-wrap">
                  {SUGGESTIONS.map(s => (
                    <button
                      key={s}
                      onClick={() => send(s)}
                      className="text-xs px-3 py-1.5 rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:border-[#3b82f6]/40 hover:text-[#3b82f6] hover:bg-[#eff6ff] dark:hover:bg-[rgba(59,130,246,0.15)] transition-colors shadow-sm font-semibold"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Input Form */}
            <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-850 bg-white dark:bg-slate-900">
              <div className="flex items-center gap-3">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
                  placeholder="Ask your AI coach anything..."
                  className="flex-1 px-4 py-2.5 rounded-xl border bg-white dark:bg-slate-950 text-sm text-[#0f172a] dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-200 placeholder:text-[#94a3b8] dark:placeholder:text-[#475569]"
                  style={{ borderColor: 'rgba(0,0,0,0.07)' }}
                />
                
                <GradientButton
                  onClick={() => send()}
                  disabled={loading || !input.trim()}
                  className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 !p-0"
                >
                  <Send size={16} />
                </GradientButton>
              </div>
            </div>
          </Card>
        </div>

        {/* Right Panel: Evaluators & Suggestions */}
        <div className="col-span-12 lg:col-span-3 flex flex-col space-y-4">
          {/* Instant AI Feedback Evaluator */}
          <Card>
            <h3 className="text-base font-bold text-[#0f172a] dark:text-white mb-4 flex items-center gap-2">
              <Sparkles size={16} className="text-indigo-500" />
              <span>Instant AI Feedback</span>
            </h3>
            
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5 text-xs font-bold text-slate-600 dark:text-slate-400">
                  <span>Communication</span>
                  <span>{feedback.communication}/10</span>
                </div>
                <ProgressBar value={feedback.communication * 10} color="#3b82f6" height={6} />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5 text-xs font-bold text-slate-600 dark:text-slate-400">
                  <span>Confidence</span>
                  <span>{feedback.confidence}/10</span>
                </div>
                <ProgressBar value={feedback.confidence * 10} color="#a855f7" height={6} />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5 text-xs font-bold text-slate-600 dark:text-slate-400">
                  <span>Technical Accuracy</span>
                  <span>{feedback.accuracy}/10</span>
                </div>
                <ProgressBar value={feedback.accuracy * 10} color="#10b981" height={6} />
              </div>
            </div>
          </Card>

          {/* Actionable Suggestions */}
          <Card>
            <h3 className="text-sm font-bold text-[#0f172a] dark:text-white mb-3">
              Actionable Suggestions
            </h3>
            <ul className="space-y-3.5">
              {feedback.suggestions.map((s, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-400 font-semibold leading-relaxed">
                  <span className="text-[#3b82f6] mt-0.5 font-bold">•</span>
                  <span>{s}</span>
                </li>
              ))}
            </ul>
          </Card>

          {/* Session Insights */}
          <Card>
            <h3 className="text-base font-bold text-[#0f172a] dark:text-white mb-3">
              Session Insights
            </h3>
            <div className="space-y-3">
              {[
                { label: 'Topics Covered', value: `${sessionStats.topicsCovered}`, color: '#3b82f6', icon: Brain },
                { label: 'Coaching Hours', value: `${sessionStats.coachingHours.toFixed(1)}`, color: '#a855f7', icon: Clock },
                { label: 'Improvement Rate', value: `${sessionStats.improvementRate >= 0 ? '+' : ''}${sessionStats.improvementRate}%`, color: '#10b981', icon: Activity }
              ].map((s) => {
                const Icon = s.icon;
                return (
                  <div key={s.label} className="flex items-center justify-between py-2 border-b last:border-0 dark:border-slate-800">
                    <span className="text-[13px] text-[#475569] dark:text-slate-450 flex items-center gap-1.5">
                      <Icon size={14} className="text-slate-400" />
                      {s.label}
                    </span>
                    <span className="text-lg font-bold" style={{ color: s.color }}>
                      {s.value}
                    </span>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </div>
    </motion.div>
  );
}

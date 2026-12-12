'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  Sparkles,
  MessageSquare,
  Code,
  Brain,
  Terminal,
  CheckCircle,
  Circle,
  ArrowRight
} from 'lucide-react';
import { Card } from '@/components/ui/PrepCard';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Pill } from '@/components/ui/Pill';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { Skeleton } from '@/components/ui/skeleton-card';
import { ErrorCard } from '@/components/ui/error-card';

const planItems = [
  {
    text: 'Practice 2 system design problems this week',
    done: true,
  },
  {
    text: 'Review behavioral STAR framework',
    done: false,
  },
  {
    text: 'Mock interview Friday at 4pm',
    done: false,
  },
  {
    text: 'Complete 5 medium coding problems',
    done: true,
  },
];

export default function DashboardPage() {
  const router = useRouter();
  const [data, setData] = useState(null);
  const [user, setUser] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [load, setLoad] = useState(true);
  const [error, setError] = useState(null);

  // Stats & dynamic values
  const stats = data?.stats || {};
  const recentSessions = data?.recentSessions || [];

  // Animated Readiness Counter
  const targetReadiness = stats.avgScore || 0;
  const [readiness, setReadiness] = useState(0);

  useEffect(() => {
    Promise.all([
      fetch('/api/users/me', { credentials: 'include' }).then(r => r.json()),
      fetch('/api/analytics/overview', { credentials: 'include' }).then(r => r.json()),
      fetch('/api/bookings/mine', { credentials: 'include' }).then(r => r.json()),
    ]).then(([userRes, analyticsRes, bookingsRes]) => {
      if (userRes.success) {
        const u = userRes.user;
        if (u?.isAdmin) {
          router.replace('/admin');
          return;
        }
        if (u?.accountType === 'interviewer') {
          router.replace('/interviewer');
          return;
        }
        if (u?.accountType === 'company') {
          router.replace('/company');
          return;
        }
        setUser(u);
      }
      if (analyticsRes.success) setData(analyticsRes);
      if (bookingsRes.success) setBookings(bookingsRes.bookings || []);
    }).catch(() => setError('Failed to load dashboard data.')).finally(() => setLoad(false));
  }, [router]);

  useEffect(() => {
    if (load || !targetReadiness) return;
    let start = 0;
    const end = targetReadiness;
    if (start === end) return;
    
    const duration = 1200;
    const range = end - start;
    let current = start;
    const increment = end > start ? 1 : -1;
    const stepTime = Math.abs(Math.floor(duration / range));
    
    const timer = setInterval(() => {
      current += increment;
      setReadiness(current);
      if (current === end) {
        clearInterval(timer);
      }
    }, stepTime || 15);
    
    return () => clearInterval(timer);
  }, [load, targetReadiness]);

  if (error) return <ErrorCard message={error} onRetry={() => { setError(null); setLoad(true); window.location.reload(); }} />;
  
  if (load) return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-9 w-64 rounded-lg bg-slate-200 dark:bg-slate-800" />
        <Skeleton className="h-4 w-96 rounded-lg bg-slate-200 dark:bg-slate-800" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 md:gap-6">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-32 rounded-2xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
        ))}
      </div>
      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-12 lg:col-span-6">
          <div className="h-72 rounded-2xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
        </div>
        <div className="col-span-12 lg:col-span-6">
          <div className="h-72 rounded-2xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
        </div>
      </div>
    </div>
  );

  const commScore = data?.dimensions?.communicationClarity || stats.avgScore || 0;
  const techScore = data?.dimensions?.conceptUnderstanding || stats.avgScore || 0;
  const problemScore = data?.dimensions?.problemSolvingApproach || stats.avgScore || 0;

  const skillCards = [
    {
      title: 'Communication',
      icon: MessageSquare,
      iconColor: '#4f46e5',
      trend: commScore >= 75 ? 'STEADY' : 'GROWING',
      trendVariant: (commScore >= 75 ? 'success' : 'purple'),
      value: commScore,
      barColor: '#3b82f6',
      description: 'Clear and confident articulation across recent mocks.',
    },
    {
      title: 'Technical Ability',
      icon: Code,
      iconColor: '#a855f7',
      trend: techScore >= 80 ? 'TOP TIER' : 'GROWING',
      trendVariant: (techScore >= 80 ? 'success' : 'purple'),
      value: techScore,
      barColor: '#a855f7',
      description: 'Strong on fundamentals, system design improving.',
    },
    {
      title: 'Problem Solving',
      icon: Brain,
      iconColor: '#f59e0b',
      trend: 'STABLE',
      trendVariant: 'warning',
      value: problemScore,
      barColor: '#f59e0b',
      description: 'Consistent approach, work on edge case handling.',
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      {/* Hero Banner */}
      <Card className="!p-0 overflow-hidden">
        <div className="flex flex-col md:flex-row items-stretch min-h-[200px]">
          <div className="flex-1 p-8 flex flex-col justify-center">
            <h1 className="text-[30px] font-extrabold tracking-[-0.03em] text-[#0f172a] dark:text-white leading-tight">
              Welcome back, <span className="gradient-text">{user?.name?.split(' ')[0] || 'there'}</span>
            </h1>
            <p className="mt-3 text-sm text-[#475569] dark:text-slate-400 leading-relaxed max-w-lg font-medium">
              {stats.totalSessions > 0 
                ? "Your performance is increasing steadily. You're currently ranked in the top 10% of engineering candidates this week."
                : "Welcome to PrepEdge! Setup your target profile, analyze your resume, and kickstart your mock practice rounds."
              }
            </p>
            <div className="flex gap-3 mt-5">
              <div
                className="flex items-center gap-3 px-4 py-2.5 rounded-xl border border-slate-200/50 dark:border-slate-800/40 bg-white/40 dark:bg-slate-900/30"
              >
                <div>
                  <div className="text-[10px] font-bold uppercase text-[#94a3b8] tracking-[0.08em]">
                    Interview Readiness
                  </div>
                  <div className="text-xl font-extrabold text-[#3b82f6]">{readiness}%</div>
                </div>
              </div>
              <div
                className="flex items-center gap-3 px-4 py-2.5 rounded-xl border border-slate-200/50 dark:border-slate-800/40 bg-white/40 dark:bg-slate-900/30"
              >
                <div>
                  <div className="text-[10px] font-bold uppercase text-[#94a3b8] tracking-[0.08em]">
                    Completed Mocks
                  </div>
                  <div className="text-xl font-extrabold text-[#a855f7]">{stats.totalSessions || 0}</div>
                </div>
              </div>
            </div>
          </div>
          <div className="w-full md:w-[220px] flex items-center justify-center p-6 bg-slate-50/50 dark:bg-slate-950/20 border-t md:border-t-0 md:border-l border-slate-100/60 dark:border-slate-800/60">
            <ProgressRing
              value={readiness}
              max={100}
              size={110}
              strokeWidth={8}
              color="gradient"
              label="Readiness"
            />
          </div>
        </div>
      </Card>

      {/* Skill Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {skillCards.map((skill) => {
          const Icon = skill.icon;
          return (
            <Card key={skill.title} hover className="relative">
              <div className="absolute top-4 right-4">
                <Pill variant={skill.trendVariant}>{skill.trend}</Pill>
              </div>
              <div className="flex items-center gap-3 mb-4">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center"
                  style={{
                    background: `${skill.iconColor}12`,
                  }}
                >
                  <Icon
                    size={20}
                    style={{
                      color: skill.iconColor,
                    }}
                    strokeWidth={1.8}
                  />
                </div>
                <h3 className="text-base font-bold text-[#0f172a] dark:text-white">
                  {skill.title}
                </h3>
              </div>
              <div className="flex items-center gap-3 mb-3">
                <ProgressBar value={skill.value} color={skill.barColor} />
                <span className="text-sm font-bold text-[#0f172a] dark:text-white flex-shrink-0">
                  {skill.value}%
                </span>
              </div>
              <p className="text-[13px] text-[#475569] dark:text-slate-400 leading-relaxed font-medium">
                {skill.description}
              </p>
            </Card>
          );
        })}
      </div>

      {/* Bottom 2-column */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* AI Plan */}
        <Card>
          <div className="flex items-center gap-2 mb-5">
            <Sparkles size={18} className="text-indigo-500" />
            <h3 className="text-base font-bold text-[#0f172a] dark:text-white">
              AI Personalized Plan
            </h3>
          </div>
          <div className="space-y-3.5">
            {planItems.map((item, i) => (
              <div key={i} className="flex items-start gap-3">
                {item.done ? (
                  <CheckCircle
                    size={18}
                    className="text-emerald-500 mt-0.5 flex-shrink-0"
                  />
                ) : (
                  <Circle
                    size={18}
                    className="text-[#94a3b8] mt-0.5 flex-shrink-0"
                  />
                )}
                <span
                  className={`text-sm font-semibold leading-relaxed ${item.done ? 'text-[#94a3b8] dark:text-slate-600 line-through' : 'text-[#475569] dark:text-slate-400'}`}
                >
                  {item.text}
                </span>
              </div>
            ))}
          </div>
          <Link
            href="/dashboard/study-plan"
            className="w-full mt-6 py-2.5 border border-slate-200/60 dark:border-slate-800 rounded-xl text-xs font-bold text-slate-500 dark:text-slate-450 hover:bg-slate-50 dark:hover:bg-slate-800/40 hover:text-slate-700 dark:hover:text-white transition-all flex items-center justify-center gap-1.5"
          >
            View Full Roadmap <ArrowRight size={12} />
          </Link>
        </Card>

        {/* Mock History */}
        <Card>
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2">
              <Terminal size={18} className="text-indigo-500" />
              <h3 className="text-base font-bold text-[#0f172a] dark:text-white">
                Mock Evaluation History
              </h3>
            </div>
            <Link 
              href="/dashboard/history" 
              className="text-xs font-bold text-[#3b82f6] flex items-center gap-1 hover:underline"
            >
              View Full History <ArrowRight size={12} />
            </Link>
          </div>
          <div className="space-y-2.5">
            {recentSessions.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-xs font-bold text-slate-400 dark:text-slate-550">
                  No mock sessions completed yet. Start your first round to see results.
                </p>
                <Link href="/dashboard/interview" className="text-xs font-bold text-[#3b82f6] hover:underline mt-2.5 inline-block">
                  Launch Mock Interview →
                </Link>
              </div>
            ) : (
              recentSessions.slice(0, 5).map((item, i) => {
                const score = item.avgScore !== undefined ? item.avgScore : (item.summary?.avgScore || 0);
                const dateString = new Date(item.completedAt || item.createdAt).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric'
                });
                return (
                  <div
                    key={item._id || i}
                    className="flex items-center justify-between py-2.5 border-b last:border-0 border-slate-100 dark:border-slate-800/40"
                  >
                    <div className="flex flex-col min-w-0">
                      <span className="text-[11px] text-[#94a3b8] font-bold">
                        {dateString}
                      </span>
                      <span className="text-[13px] text-[#0f172a] dark:text-slate-200 font-bold truncate">
                        {item.role}
                      </span>
                    </div>
                    <Pill
                      variant={score >= 70 ? 'success' : 'warning'}
                      size="sm"
                    >
                      {score}/100
                    </Pill>
                  </div>
                );
              })
            )}
          </div>
        </Card>
      </div>
    </motion.div>
  );
}

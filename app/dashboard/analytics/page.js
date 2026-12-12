'use client';
import { useEffect, useState } from 'react';
import { ErrorCard } from '@/components/ui/error-card';
import { Pill } from '@/components/ui/Pill';
import { Card } from '@/components/ui/PrepCard';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select-2';
import { TrendingUp, TrendingDown, Minus, Sparkles, Award, Calendar, BarChart2, Zap, BookOpen, Clock, Target } from 'lucide-react';
import { motion } from 'framer-motion';
import {
  ResponsiveContainer,
  BarChart, Bar,
  XAxis, YAxis,
  Tooltip, CartesianGrid,
  Cell,
  Area, AreaChart,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
} from 'recharts';

const PERIODS = {
  '5': { key: '5', label: 'Last 5 sessions' },
  '10': { key: '10', label: 'Last 10 sessions' },
  all: { key: 'all', label: 'All sessions' },
};

export default function AnalyticsPage() {
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]   = useState(null);
  const [selectedPeriod, setSelectedPeriod] = useState('10');

  const load = () => {
    setLoading(true);
    fetch('/api/analytics/overview', { credentials: 'include' })
      .then(r => r.json())
      .then(d => { if (d.success) setData(d); })
      .catch(() => setError('Failed to load analytics.')).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  if (error) return <ErrorCard message={error} onRetry={() => { setError(null); load(); }} />;
  
  if (loading) {
    return (
      <div className="p-10 flex flex-col items-center justify-center gap-3 min-h-64">
        <div style={{ width: 40, height: 40, border: '3px solid #eff6ff', borderTop: '3px solid #3b82f6', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        <p className="text-slate-400 text-sm">Loading your analytics...</p>
      </div>
    );
  }

  if (!data || !data.stats?.totalSessions) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-[28px] font-extrabold tracking-[-0.03em] text-[#0f172a] dark:text-white">
              Performance <span className="gradient-text">Analytics</span>
            </h1>
            <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">Your complete performance breakdown</p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
          {[['Total Sessions', '—', '#3b82f6'], ['Total Questions', '—', '#a855f7'], ['Avg Score', '—%', '#10b981'], ['Best Score', '—%', '#f59e0b'], ['Pass Rate', '—%', '#6366f1']].map(([l, v, c]) => (
            <Card key={l}>
              <div className="text-[24px] font-bold" style={{ color: c }}>{v}</div>
              <div className="text-[11px] font-semibold uppercase text-[#94a3b8] tracking-wide mt-1">{l}</div>
            </Card>
          ))}
        </div>

        <div className="rounded-2xl border-2 border-dashed flex flex-col items-center justify-center py-16 px-6 text-center" style={{ borderColor: 'rgba(99,102,241,0.2)', background: 'linear-gradient(135deg, rgba(59,130,246,0.03), rgba(168,85,247,0.03))' }}>
          <div className="w-16 h-16 rounded-full bg-indigo-50 dark:bg-slate-800 flex items-center justify-center mb-4">
            <BarChart2 className="w-8 h-8 text-indigo-500" />
          </div>
          <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">No analytics yet</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm leading-relaxed mb-6 font-semibold">
            Complete your first mock interview session to unlock your performance dashboard — score trends, dimension analysis, role performance, and weekly progress.
          </p>
          <a
            href="/dashboard/interview"
            className="gradient-btn px-6 py-3 rounded-xl font-bold text-sm text-white shadow-lg shadow-blue-500/10 inline-block text-decoration-none"
          >
            Start Mock Interview →
          </a>
        </div>
      </div>
    );
  }

  const s   = data.stats || {};
  const dim = data.dimensions || {};

  const dimensions = [
    { label: 'Concept Understanding',  value: dim.conceptUnderstanding   || 0, color: '#3b82f6' },
    { label: 'Communication Clarity',  value: dim.communicationClarity   || 0, color: '#14b8a6' },
    { label: 'Real-World Application', value: dim.realWorldApplication   || 0, color: '#f59e0b' },
    { label: 'Problem-Solving',        value: dim.problemSolvingApproach || 0, color: '#a855f7' },
  ];

  const statCards = [
    { label: 'Total Sessions',  value: s.totalSessions || 0,    icon: Clock,       color: '#3b82f6' },
    { label: 'Total Questions', value: s.totalQuestions || 0,   icon: BookOpen,    color: '#a855f7' },
    { label: 'Avg Score',       value: `${s.avgScore || 0}%`,   icon: Target,      color: '#10b981' },
    { label: 'Best Score',      value: `${s.bestScore || 0}%`,  icon: Award,       color: '#f59e0b' },
    { label: 'Pass Rate',       value: `${s.passRate || 0}%`,   icon: Zap,         color: '#6366f1' },
  ];

  /* Build filtered score trend data */
  const allScoreTrend = (data.scoreTrend || []).map((t, i) => ({
    week: `S${t.session}`,
    score: t.score || 0,
    role:  t.role,
    date:  t.date,
  }));

  const getFilteredTrend = () => {
    switch (selectedPeriod) {
      case '5':  return allScoreTrend.slice(-5);
      case '10': return allScoreTrend.slice(-10);
      default:   return allScoreTrend;
    }
  };

  const filteredTrend = getFilteredTrend();
  const totalScore = filteredTrend.reduce((sum, item) => sum + item.score, 0);
  const avgScore = filteredTrend.length ? Math.round(totalScore / filteredTrend.length) : 0;
  const lastScore = filteredTrend[filteredTrend.length - 1]?.score || 0;
  const prevScore = filteredTrend[filteredTrend.length - 2]?.score || 0;
  const percentChange = prevScore > 0 ? ((lastScore - prevScore) / prevScore) * 100 : 0;

  const weeklyProgress = (data.progressTracking || []).map((w, i) => ({
    name: w.week ? new Date(w.week).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }) : `W${i+1}`,
    mocks: w.attempts || 0,
    score: w.avgScore || 0,
  }));

  const radarData = dimensions.map(d => ({
    subject: d.label.replace(' Understanding', '').replace(' Clarity', '').replace(' Application', '').replace(' Approach', ''),
    A: d.value
  }));

  const currentPeriod = PERIODS[selectedPeriod];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-extrabold tracking-[-0.03em] text-[#0f172a] dark:text-white leading-tight">
            Performance <span className="gradient-text">Analytics</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
            Your complete performance breakdown
          </p>
        </div>

        <Select value={selectedPeriod} onValueChange={(val) => setSelectedPeriod(val)}>
          <SelectTrigger className="h-9 w-[160px] text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            {currentPeriod.label}
          </SelectTrigger>
          <SelectContent align="end">
            {Object.values(PERIODS).map((period) => (
              <SelectItem key={period.key} value={period.key}>
                {period.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        {statCards.map((s) => {
          const Icon = s.icon;
          return (
            <Card key={s.label} hover>
              <div className="flex items-center justify-between mb-3">
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center"
                  style={{ background: `${s.color}12` }}
                >
                  <Icon size={16} style={{ color: s.color }} />
                </div>
              </div>
              <div className="text-[26px] font-bold tracking-tight" style={{ color: s.color }}>
                {s.value}
              </div>
              <div className="text-[10px] font-semibold uppercase text-[#94a3b8] tracking-wide mt-1">
                {s.label}
              </div>
            </Card>
          );
        })}
      </div>

      <div className="grid grid-cols-12 gap-6">
        {/* Score Trend Area Chart */}
        <div className="col-span-12 lg:col-span-8">
          <Card>
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-base font-bold text-[#0f172a] dark:text-slate-200 flex items-center gap-2">
                <BarChart2 className="w-4 h-4 text-blue-500" />
                Score Trend ({currentPeriod.label})
              </h3>
              {filteredTrend.length >= 2 && (
                <Pill variant={percentChange > 0 ? 'success' : percentChange < 0 ? 'danger' : 'info'} size="sm">
                  {percentChange > 0 ? '+' : ''}{percentChange.toFixed(1)}% change
                </Pill>
              )}
            </div>

            {filteredTrend.length > 0 ? (
              <ResponsiveContainer width="100%" height={240}>
                <AreaChart data={filteredTrend}>
                  <defs>
                    <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.2} />
                      <stop offset="100%" stopColor="#a855f7" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="week"
                    tick={{ fontSize: 11, fill: '#94a3b8', fontWeight: 650 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#94a3b8', fontWeight: 650 }}
                    axisLine={false}
                    tickLine={false}
                    domain={[0, 100]}
                  />
                  <Tooltip
                    cursor={{ stroke: 'rgba(59, 130, 246, 0.2)', strokeWidth: 1 }}
                    contentStyle={{
                      background: 'rgba(15, 23, 42, 0.95)',
                      border: '1px solid rgba(255, 255, 255, 0.08)',
                      borderRadius: 12,
                      fontSize: 12,
                      color: '#f8fafc',
                      boxShadow: '0 10px 15px -3px rgba(0,0,0,0.3)',
                    }}
                    itemStyle={{ color: '#3b82f6', fontWeight: 600 }}
                    labelStyle={{ color: '#94a3b8', fontWeight: 700 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="score"
                    stroke="#3b82f6"
                    strokeWidth={2.5}
                    fill="url(#scoreGrad)"
                    dot={{
                      r: 4,
                      fill: '#3b82f6',
                      strokeWidth: 2,
                      stroke: '#fff',
                    }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[240px] flex items-center justify-center text-sm text-slate-400 font-semibold">
                No session data for this period
              </div>
            )}
          </Card>
        </div>

        {/* Radar Chart */}
        <div className="col-span-12 lg:col-span-4">
          <Card>
            <h3 className="text-base font-bold text-[#0f172a] dark:text-slate-200 mb-4 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-purple-500" />
              Skill Radar
            </h3>
            <ResponsiveContainer width="100%" height={240}>
              <RadarChart data={radarData}>
                <PolarGrid stroke="rgba(148,163,184,0.15)" />
                <PolarAngleAxis
                  dataKey="subject"
                  tick={{ fontSize: 10, fill: '#475569', fontWeight: 600 }}
                />
                <PolarRadiusAxis
                  tick={false}
                  axisLine={false}
                  domain={[0, 100]}
                />
                <Radar
                  dataKey="A"
                  stroke="#4f46e5"
                  fill="#4f46e5"
                  fillOpacity={0.15}
                  strokeWidth={2}
                />
              </RadarChart>
            </ResponsiveContainer>
          </Card>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-6">
        {/* Weekly Progress Bar Chart */}
        <div className="col-span-12 lg:col-span-7">
          <Card>
            <h3 className="text-base font-bold text-[#0f172a] dark:text-slate-200 mb-5 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-purple-500" />
              Weekly Mocks Activity
            </h3>
            {weeklyProgress.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={weeklyProgress}>
                  <defs>
                    <linearGradient id="mockGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#3b82f6" />
                      <stop offset="100%" stopColor="#3b82f6" stopOpacity={0.6} />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: '#94a3b8', fontWeight: 650 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#94a3b8', fontWeight: 650 }}
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(255, 255, 255, 0.04)' }}
                    contentStyle={{
                      background: 'rgba(15, 23, 42, 0.95)',
                      border: '1px solid rgba(255, 255, 255, 0.08)',
                      borderRadius: 12,
                      fontSize: 12,
                      color: '#f8fafc',
                      boxShadow: '0 10px 15px -3px rgba(0,0,0,0.3)',
                    }}
                    itemStyle={{ color: '#3b82f6', fontWeight: 600 }}
                    labelStyle={{ color: '#94a3b8', fontWeight: 700 }}
                  />
                  <Bar
                    dataKey="mocks"
                    fill="url(#mockGrad)"
                    radius={[6, 6, 0, 0]}
                    barSize={20}
                    name="Sessions"
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[200px] flex items-center justify-center text-sm text-slate-400 font-semibold">
                No progress tracking data available
              </div>
            )}
          </Card>
        </div>

        {/* Dimension Averages Progress Bar List */}
        <div className="col-span-12 lg:col-span-5">
          <Card>
            <h3 className="text-base font-bold text-[#0f172a] dark:text-slate-200 mb-4">
              Dimension Averages
            </h3>
            <div className="space-y-3.5">
              {dimensions.map((d) => (
                <div key={d.label}>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[13px] font-medium text-[#475569] dark:text-slate-400">
                      {d.label}
                    </span>
                    <span className="text-[13px] font-bold text-[#0f172a] dark:text-slate-200">
                      {d.value}%
                    </span>
                  </div>
                  <ProgressBar value={d.value} color={d.color} height={6} />
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* Role Performance Bento Grid */}
      <div className="grid grid-cols-1 gap-6">
        <Card>
          <h3 className="text-base font-bold text-[#0f172a] dark:text-slate-200 mb-4 flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-500" />
            Role Performance Breakdown
          </h3>
          {data.rolePerformance?.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {data.rolePerformance.map((r, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between p-3.5 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-100 dark:border-slate-800"
                >
                  <div>
                    <span className="text-sm text-slate-800 dark:text-slate-200 font-bold block">{r.role}</span>
                    <span className="text-xs text-slate-400 font-semibold">{r.attempts} session{r.attempts !== 1 ? 's' : ''} attempts</span>
                  </div>
                  <div className="text-right">
                    <span className={`text-base font-black ${r.avgScore >= 70 ? 'text-emerald-600 dark:text-emerald-400' : r.avgScore >= 50 ? 'text-amber-600 dark:text-amber-400' : 'text-red-500 dark:text-red-400'}`}>
                      {r.avgScore}%
                    </span>
                    <span className="text-[10px] text-slate-400 block uppercase font-bold">Avg Score</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-sm text-slate-400 font-semibold py-4">No role performance data recorded yet</div>
          )}
        </Card>
      </div>
    </motion.div>
  );
}

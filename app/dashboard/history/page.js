'use client';
import { useState, useEffect, useCallback } from 'react';
import { ErrorCard } from '@/components/ui/error-card';
import { Card } from '@/components/ui/PrepCard';
import { Pill } from '@/components/ui/Pill';
import { GradientButton } from '@/components/ui/GradientButton';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { motion, AnimatePresence } from 'framer-motion';
import { Calendar, ChevronDown, Award, Clock, Search, ListFilter } from 'lucide-react';

export default function HistoryPage() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [expanded, setExpanded] = useState(null);
  const PER_PAGE = 10;

  const load = useCallback(() => {
    setLoading(true);
    fetch(`/api/interviews/sessions?status=completed&page=${page}&limit=${PER_PAGE}`, { credentials: 'include' })
      .then(r => r.json())
      .then(d => {
        if (d.success) {
          setSessions(d.sessions);
          setTotal(d.total);
        }
      })
      .catch(() => setError('Failed to load history.'))
      .finally(() => setLoading(false));
  }, [page]);

  useEffect(() => {
    load();
  }, [load]);

  const gradeVariant = g => ({
    'A+': 'success',
    'A': 'success',
    'B': 'purple',
    'C': 'warning',
    'D': 'warning',
    'F': 'danger'
  }[g] || 'muted');

  const sentVariant = s => ({
    'Excellent': 'success',
    'Good': 'info',
    'Average': 'warning',
    'Needs Work': 'warning',
    'Poor': 'danger',
    'No Answer': 'muted'
  }[s] || 'muted');

  if (error) return <ErrorCard message={error} onRetry={() => { setError(null); load(); }} />;
  
  if (loading) {
    return (
      <div className="p-8 flex flex-col items-center justify-center min-h-[260px] gap-3">
        <div style={{ width: 36, height: 36, border: '3px solid rgba(59, 130, 246, 0.1)', borderTop: '3px solid #3b82f6', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }}/>
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        <p className="text-slate-400 text-sm">Loading your history...</p>
      </div>
    );
  }

  // Client side search filtering
  const filteredSessions = sessions.filter(s => 
    s.role?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.difficulty?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      <div>
        <h1 className="text-[28px] font-extrabold tracking-[-0.03em] text-[#0f172a] dark:text-white leading-tight">
          Session <span className="gradient-text">History</span>
        </h1>
        <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
          All your past interview sessions
        </p>
      </div>

      {/* Filters & Search */}
      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by role or difficulty..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-200 placeholder:text-[#94a3b8] dark:placeholder:text-slate-500 dark:text-white"
            style={{ borderColor: 'rgba(0,0,0,0.07)' }}
          />
        </div>
        <div className="flex gap-1.5 items-center">
          <Pill variant="blue" className="gap-1">
            <ListFilter size={12} />
            <span>Mock Interviews</span>
          </Pill>
        </div>
      </div>

      {filteredSessions.length === 0 ? (
        <Card className="py-16 text-center">
          <div className="flex justify-center mb-4">
            <div className="w-16 h-16 rounded-full bg-slate-55/10 dark:bg-slate-800 flex items-center justify-center">
              <Clock size={32} className="text-slate-400" />
            </div>
          </div>
          <h3 className="font-extrabold text-[#0f172a] dark:text-slate-200 mb-2">No sessions found</h3>
          <p className="text-slate-400 text-sm font-semibold">Start your first mock interview to see history here.</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredSessions.map((s) => (
            <Card key={s._id} hover className="!p-0 overflow-hidden">
              <div
                className="flex items-center justify-between px-6 py-4 cursor-pointer hover:bg-slate-50/40 dark:hover:bg-slate-900/30 transition-colors"
                onClick={() => setExpanded(expanded === s._id ? null : s._id)}
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="shrink-0">
                    <Pill variant={gradeVariant(s.summary?.grade)} size="sm" className="h-9 w-9 flex items-center justify-center font-extrabold text-sm rounded-xl">
                      {s.summary?.grade || '—'}
                    </Pill>
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-[14px] font-bold text-[#0f172a] dark:text-white truncate">
                      {s.role}
                    </h3>
                    <div className="flex items-center gap-3.5 mt-1 text-[12px] text-[#94a3b8] flex-wrap">
                      <span className="capitalize font-semibold">{s.difficulty}</span>
                      <span>•</span>
                      <span className="font-semibold">{s.summary?.answeredQuestions || 0}/{s.summary?.totalQuestions || 0} answered</span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <Calendar size={12} />
                        {new Date(s.completedAt || s.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4 flex-shrink-0">
                  <div className="text-right">
                    <div className="text-2xl font-bold text-[#3b82f6] leading-none">
                      {s.summary?.avgScore || 0}%
                    </div>
                    <div className="text-[10px] font-semibold uppercase text-[#94a3b8] tracking-wide mt-1">
                      Score
                    </div>
                  </div>
                  <ChevronDown
                    size={16}
                    className={`text-[#94a3b8] transition-transform duration-300 ${expanded === s._id ? 'rotate-180' : ''}`}
                  />
                </div>
              </div>

              <AnimatePresence>
                {expanded === s._id && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.25 }}
                    className="border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/20 dark:bg-slate-950/20 overflow-hidden"
                  >
                    <div className="p-6 space-y-6">
                      {/* Metric Rings Grid */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                        {[
                          ['Concept Understanding', s.summary?.avgConceptUnderstanding || 0, '#3b82f6'],
                          ['Communication Clarity', s.summary?.avgCommunicationClarity || 0, '#14b8a6'],
                          ['Real-World Application', s.summary?.avgRealWorldApplication || 0, '#f59e0b'],
                          ['Problem Solving', s.summary?.avgProblemSolvingApproach || 0, '#a855f7']
                        ].map(([l, v, c]) => (
                          <div key={l} className="bg-white dark:bg-slate-900 rounded-2xl p-4 flex flex-col items-center justify-center border border-slate-100 dark:border-slate-800/60 shadow-sm">
                            <ProgressRing value={v} max={100} size={56} strokeWidth={4.5} color={c} />
                            <div className="text-xs font-bold text-slate-600 dark:text-slate-400 mt-2 text-center">{l}</div>
                          </div>
                        ))}
                      </div>

                      {/* Question Breakdown List */}
                      <div className="space-y-3">
                        <div className="text-[11px] font-extrabold text-[#94a3b8] uppercase tracking-wider mb-2">Question Breakdown</div>
                        {s.answers?.map((a, i) => (
                          <div key={i} className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-100 dark:border-slate-800/60 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-start sm:items-center gap-3 flex-1 min-w-0">
                              <span className="w-6 h-6 rounded-lg bg-indigo-50 dark:bg-slate-800 text-[#a855f7] dark:text-indigo-400 flex items-center justify-center text-xs font-black flex-shrink-0 mt-0.5 sm:mt-0">
                                Q{i + 1}
                              </span>
                              <span className="text-sm text-slate-700 dark:text-slate-300 font-bold truncate">
                                {a.questionText}
                              </span>
                            </div>
                            <div className="flex items-center gap-3 self-end sm:self-auto flex-shrink-0">
                              <Pill variant={sentVariant(a.evaluation?.sentiment)}>
                                {a.evaluation?.sentiment}
                              </Pill>
                              <span className="text-sm font-black text-[#a855f7]">{a.evaluation?.score || 0}%</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </Card>
          ))}
        </div>
      )}

      {total > PER_PAGE && (
        <div className="flex justify-center items-center gap-3 pt-6">
          <GradientButton
            size="sm"
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1}
            className="shadow-sm shadow-blue-500/5"
          >
            ← Prev
          </GradientButton>
          <span className="text-xs font-semibold text-slate-505 dark:text-slate-400">
            Page {page} of {Math.ceil(total / PER_PAGE)}
          </span>
          <GradientButton
            size="sm"
            onClick={() => setPage(p => p + 1)}
            disabled={page * PER_PAGE >= total}
            className="shadow-sm shadow-blue-500/5"
          >
            Next →
          </GradientButton>
        </div>
      )}
    </motion.div>
  );
}

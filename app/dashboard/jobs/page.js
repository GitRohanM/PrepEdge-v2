'use client';
import { CountUp } from '@/components/ui/count-up';
import { JobDetails } from '@/components/ui/job-details';
import { EmptyState } from '@/components/ui/empty-state';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import { useState, useEffect, useRef } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ErrorCard } from '@/components/ui/error-card';
import { Card } from '@/components/ui/PrepCard';
import { GradientButton } from '@/components/ui/GradientButton';
import { Pill } from '@/components/ui/Pill';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, MapPin, Briefcase, Calendar, CheckCircle2, X, ExternalLink, ChevronDown, ChevronUp } from 'lucide-react';

export default function JobBoardPage() {
  const [jobs, setJobs] = useState([]);
  const [error, setError] = useState(null);
  const [applied, setApplied] = useState([]);
  const [myApps, setMyApps] = useState([]);
  const [loading, setLoad] = useState(true);
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState('browse');
  const [typeFilter, setTypeFilter] = useState('All');
  const applyTrigger = useRef(null);
  const [applyingTo, setApplyingTo] = useState(null);
  const [mockScore, setMockScore] = useState(null);
  const [shareScore, setShareScore] = useState(false);
  const [sharing, setSharing] = useState('');
  const [message, setMessage] = useState('');
  const [expandedJobId, setExpandedJobId] = useState(null);
  const [submitting, setSubmit] = useState(false);
  const [toast, setToast] = useState('');

  const load = () => {
    setLoad(true);
    Promise.all([
      fetch('/api/jobs').then(r => r.json()),
      fetch('/api/jobs/apply', { credentials: 'include' }).then(r => r.json()),
    ])
      .then(([j, a]) => {
        if (!j.success || !Array.isArray(j.jobs) || !a.success || !Array.isArray(a.applications)) throw new Error();
        setJobs(j.jobs);
        setMyApps(a.applications);
        setMockScore(a.mockScore ?? null);
        setApplied(a.applications.map(x => x.job?._id?.toString() || x.job?.toString()));
      })
      .catch(() => setError('Failed to load jobs.'))
      .finally(() => setLoad(false));
  };

  useEffect(() => {
    load();
  }, []);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  function closeApplication() {
    setApplyingTo(null);
    setMessage('');
    setShareScore(false);
  }

  async function applyJob(jobId) {
    setSubmit(true);
    try {
      const res = await fetch('/api/jobs/apply', {
        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId, message, shareScore }),
      });
      const data = await res.json();
      if (!data.success) return showToast(data.message || 'Unable to apply.');
      setApplied(a => [...a, jobId]);
      setJobs(js => js.map(j => j._id === jobId ? { ...j, applicants: (j.applicants || 0) + 1 } : j));
      const job = jobs.find(j => j._id === jobId);
      setMyApps(a => [{ ...data.application, job }, ...a]);
      showToast('Application submitted!');
      closeApplication();
    } catch {
      showToast('Could not submit your application. Please try again.');
    } finally {
      setSubmit(false);
    }
  }

  async function toggleSharing(app) {
    setSharing(app._id);
    try {
      const res = await fetch('/api/jobs/apply', {
        method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appId: app._id, shareScore: app.mockScore == null }),
      });
      const data = await res.json();
      if (!data.success) return showToast(data.message || 'Unable to update sharing.');
      setMyApps(rows => rows.map(row => row._id === app._id ? { ...row, mockScore: data.mockScore } : row));
      showToast(data.mockScore == null ? 'Score hidden for this application.' : 'Score shared for this application.');
    } catch {
      showToast('Could not update sharing. Please try again.');
    } finally {
      setSharing('');
    }
  }

  const statusVariant = (status) => {
    switch (status) {
      case 'interviewed': return 'purple';
      case 'hired':
      case 'shortlisted': return 'success';
      case 'reviewed': return 'warning';
      case 'rejected': return 'danger';
      case 'applied':
      default: return 'info';
    }
  };

  const filtered = jobs.filter(j => {
    const term = search.toLowerCase();
    const matchesSearch = !search ||
      j.title?.toLowerCase().includes(term) ||
      j.companyName?.toLowerCase().includes(term) ||
      j.skills?.toLowerCase().includes(term);

    const matchesType = typeFilter === 'All' ||
      j.type?.toLowerCase().replace('-', '') === typeFilter.toLowerCase().replace('-', '');

    return matchesSearch && matchesType;
  });

  const remoteCount = jobs.filter(j => (j.location || '').toLowerCase().includes('remote')).length;
  const listedSkills = [...new Set(jobs.flatMap(j => (j.skills || '').split(',').map(s => s.trim()).filter(Boolean)))];

  const getCompanyLogoChar = (name) => {
    return (name || 'J').trim().charAt(0).toUpperCase();
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      {toast && (
        <div role="status" className="fixed top-5 right-5 bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-5 py-3 rounded-xl text-xs font-bold z-[9999] shadow-xl flex items-center gap-2 border border-slate-800 dark:border-slate-200">
          <CheckCircle2 size={14} className="text-positive" />
          {toast}
        </div>
      )}

      <Dialog.Root open={!!applyingTo} onOpenChange={open => { if (!open && !submitting) closeApplication(); }}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-slate-950/40 dark:bg-slate-950/60 backdrop-blur-sm z-[1000] flex items-center justify-center p-4">
            <Dialog.Content
              onCloseAutoFocus={event => {
                if (applyTrigger.current?.isConnected) {
                  event.preventDefault();
                  applyTrigger.current.focus();
                }
              }}
              className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl p-6 md:p-8 max-w-lg w-full max-h-[90dvh] overflow-y-auto shadow-2xl relative"
            >
              <Dialog.Close aria-label="Close application" disabled={submitting}
                className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-muted-foreground"
              >
                <X size={16} />
              </Dialog.Close>
              <Dialog.Title className="font-extrabold text-xl text-slate-900 dark:text-white mb-1.5">Apply for this Job</Dialog.Title>
              <Dialog.Description className="text-xs text-muted-foreground mb-5 font-semibold">
                {jobs.find(j => j._id === applyingTo)?.title} at <span className="gradient-text font-bold">{jobs.find(j => j._id === applyingTo)?.companyName}</span>
              </Dialog.Description>
              
              <div className="space-y-4 mb-6">
                <div>
                  <label htmlFor="cover-note" className="text-xs font-bold uppercase text-muted-foreground tracking-wider block mb-1.5">Cover Note (optional)</label>
                  <textarea id="cover-note" disabled={submitting}
                    value={message}
                    onChange={e => setMessage(e.target.value)}
                    rows={4}
                    placeholder="Introduce yourself briefly and explain why you're a great fit..."
                    className="w-full p-4 rounded-xl border border-slate-200 dark:border-slate-800 text-sm text-[#0f172a] dark:text-slate-200 bg-white dark:bg-slate-950 outline-none resize-none focus:ring-2 focus:ring-indigo-200 focus:border-[#3b82f6]"
                  />
                </div>
                {mockScore != null && (
                  <label className="flex items-start gap-3 rounded-xl bg-[var(--lavender)] p-3 text-sm">
                    <input type="checkbox" className="mt-1" disabled={submitting} checked={shareScore} onChange={e => setShareScore(e.target.checked)} />
                    <span><strong>Share my mock interview average ({mockScore}%)</strong>
                      <span className="block text-xs mt-1">Only this score is shared with the employer. You can hide it in the Applications tab.</span>
                    </span>
                  </label>
                )}
              </div>
              <div className="flex gap-3">
                <Dialog.Close disabled={submitting}
                  className="flex-1 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-bold transition-all border border-transparent"
                >
                  Cancel
                </Dialog.Close>
                <GradientButton
                  onClick={() => applyJob(applyingTo)}
                  disabled={submitting}
                  className="flex-[2] py-3 text-sm font-bold"
                >
                  {submitting ? 'Submitting...' : 'Submit Application'}
                </GradientButton>
              </div>
            </Dialog.Content>
          </Dialog.Overlay>
        </Dialog.Portal>
      </Dialog.Root>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-extrabold tracking-[-0.03em] text-[#0f172a] dark:text-white leading-tight">
            Job <span className="gradient-text">Board</span>
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Browse openings and apply directly to hiring teams.
          </p>
        </div>

        {/* Navigation tabs */}
        <div className="flex gap-1 bg-slate-100 dark:bg-slate-950 p-1.5 rounded-2xl border border-slate-200/50 dark:border-slate-800/40 w-fit">
          {[
            ['browse', 'Browse Jobs'],
            ['myapps', `Applications (${myApps.length})`]
          ].map(([key, label]) => (
            <button
              key={key}
              aria-pressed={tab === key}
              onClick={() => setTab(key)}
              className={`px-5 py-2 rounded-xl text-xs font-bold transition-all ${
                tab === key
                  ? "bg-white dark:bg-slate-900 text-info-strong shadow-sm"
                  : "text-muted-foreground hover:text-slate-800 dark:text-muted-foreground dark:hover:text-slate-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'browse' ? (
        <div className="grid grid-cols-12 gap-6">
          {/* Left panel: Filters + Listings */}
          <div className="col-span-12 lg:col-span-8 space-y-5">
            {/* Filter controls */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="relative flex-1">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label="Search roles or companies" placeholder="Search roles or companies..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-200 placeholder:text-[#94a3b8]"
                  style={{ borderColor: 'rgba(0,0,0,0.07)' }}
                />
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                {['All', 'Full-time', 'Internship', 'Contract'].map((t) => (
                  <button
                    key={t}
                    aria-pressed={typeFilter === t}
                    onClick={() => setTypeFilter(t)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border shrink-0 ${
                      typeFilter === t
                        ? 'bg-indigo-50 dark:bg-indigo-950/30 text-brand border-indigo-200 dark:border-indigo-900'
                        : 'text-muted-foreground bg-white dark:bg-slate-900 hover:bg-slate-50 border-slate-100 dark:border-slate-800'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {/* Grid listings */}
            {error ? (
              <ErrorCard message={error} onRetry={() => { setError(null); load(); }} />
            ) : loading ? (
              <SkeletonCard label="Loading jobs" />
            ) : filtered.length === 0 ? (
              <EmptyState icon={Search} title="No roles found" description="Try another search or check back later." />
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {filtered.map((j) => {
                  const logoChar = getCompanyLogoChar(j.companyName);
                  const alreadyApplied = applied.includes(j._id?.toString());
                  const isExpanded = expandedJobId === j._id;
                  return (
                    <Card key={j._id} hover className="relative flex flex-col justify-between overflow-hidden">
                      <div>
                        {/* Company Logo Header */}
                        <div className="flex items-start gap-3.5 mb-4">
                          <div
                            className="w-11 h-11 rounded-xl flex items-center justify-center text-white font-bold text-sm flex-shrink-0"
                            style={{ background: 'var(--avatar-fill)' }}
                          >
                            {logoChar}
                          </div>
                          <div className="min-w-0">
                            <h3 className="text-[15px] font-bold text-[#0f172a] dark:text-white truncate">
                              {j.title}
                            </h3>
                            <p className="text-[13px] text-brand font-semibold truncate">
                              {j.companyName}
                            </p>
                          </div>
                        </div>

                        {/* Badges / Metadata */}
                        <div className="flex items-center gap-3.5 mb-3 text-[12px] text-muted-foreground flex-wrap font-semibold">
                          {j.location && (
                            <span className="flex items-center gap-1">
                              <MapPin size={12} /> {j.location}
                            </span>
                          )}
                          <span className="flex items-center gap-1">
                            <Briefcase size={12} /> {j.type}
                          </span>
                          <span className="flex items-center gap-1">
                            <Calendar size={12} /> {new Date(j.publishedAt || j.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                          </span>
                        </div>

                        {/* Description */}
                        {j.description && !isExpanded && (
                          <p className="text-xs text-muted-foreground mb-3.5 line-clamp-2 leading-relaxed font-semibold">
                            {j.description}
                          </p>
                        )}

                        {/* Skills */}
                        {j.skills && !isExpanded && (
                          <div className="flex flex-wrap gap-1 mb-4">
                            {j.skills.split(',').slice(0, 3).map((s) => (
                              <Pill key={s} variant="muted">
                                {s.trim()}
                              </Pill>
                            ))}
                          </div>
                        )}

                        <button
                          aria-expanded={isExpanded}
                          onClick={() => setExpandedJobId(isExpanded ? null : j._id)}
                          className="mb-4 flex items-center gap-1 text-xs font-extrabold text-brand hover:underline transition-all select-none hover:translate-x-0.5"
                        >
                          {isExpanded ? (
                            <>
                              <span>Hide job details</span>
                              <ChevronUp size={13} strokeWidth={2.5} />
                            </>
                          ) : (
                            <>
                              <span>View job details</span>
                              <ChevronDown size={13} strokeWidth={2.5} />
                            </>
                          )}
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-2 items-center justify-between mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                        <div>
                          <span className="text-sm font-bold text-[#0f172a] dark:text-slate-200">
                            {j.salary || 'Salary not listed'}
                          </span>
                        </div>

                        {alreadyApplied ? (
                          <span className="text-xs font-bold text-positive bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/35 px-3 py-1.5 rounded-lg uppercase tracking-wide">
                            Applied
                          </span>
                        ) : (
                          <GradientButton
                            onClick={event => { applyTrigger.current = event.currentTarget; setApplyingTo(j._id); }}
                            size="sm"
                            className="px-4 py-2 text-xs font-bold"
                          >
                            Apply <ExternalLink size={12} />
                          </GradientButton>
                        )}
                      </div>

                      <AnimatePresence initial={false}>
                        {isExpanded && <JobDetails job={j} />}
                      </AnimatePresence>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right panel: Widgets */}
          <div className="col-span-12 lg:col-span-4 space-y-6">
            {loading ? <SkeletonCard label="Loading job statistics" /> : !error && jobs.length > 0 && (<>
              <div className="p-6 bg-gradient-to-br from-[#0c1328] to-[#1e1030] dark:from-[#080d1e] dark:to-[#170926] text-white rounded-3xl border border-white/5 shadow-xl space-y-5">
                <div className="text-[10px] font-black uppercase tracking-wider text-purple-200">Market Snapshot</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    ['Open Roles', jobs.length],
                    ['Applied', myApps.length],
                    ['Remote', remoteCount],
                    ['Core Skills', listedSkills.length]
                  ].map(([label, value]) => (
                    <div key={label} className="p-3 bg-white/5 border border-white/10 rounded-2xl">
                      <div className="text-2xl font-black tracking-tight leading-none"><CountUp value={value} /></div>
                      <div className="text-[11px] text-purple-100 font-semibold mt-1.5">{label}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Top Skills */}
              <Card hover>
                <div className="font-extrabold text-slate-900 dark:text-white text-sm mb-3.5">Skills in these listings</div>
                <div className="flex gap-1.5 flex-wrap">
                  {!listedSkills.length && <EmptyState compact title="No skills listed" />}
                  {listedSkills.slice(0, 8).map((skill) => (
                    <span
                      key={skill}
                      className="px-2.5 py-1 bg-blue-50 dark:bg-blue-950/30 border border-blue-100/50 dark:border-blue-900/30 rounded-full text-xs font-bold text-info-strong"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </Card>
            </>)}

            {/* Tips */}
            <Card hover className="bg-slate-50/50 dark:bg-slate-900/10">
              <div className="font-extrabold text-muted-foreground text-[10px] uppercase tracking-wider mb-3">Quick Prep Tips</div>
              <div className="space-y-3">
                {[
                  'Keep your resume ATS-friendly and role-specific.',
                  'Mention one strong project or measurable result in your cover note.',
                  'Practice 2 behavioural stories before recruiter calls.'
                ].map((tip, i) => (
                  <div
                    key={i}
                    className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-muted-foreground leading-relaxed font-semibold"
                  >
                    {tip}
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      ) : (
        <div className="max-w-3xl mx-auto">
          {error ? (
            <ErrorCard message={error} onRetry={() => { setError(null); load(); }} />
          ) : loading ? (
            <SkeletonCard label="Loading applications" />
          ) : myApps.length === 0 ? (
            <EmptyState icon={Briefcase} title="No applications yet" description="Jobs you apply to will appear here.">
              <GradientButton onClick={() => setTab('browse')} size="md">Browse jobs →</GradientButton>
            </EmptyState>
          ) : (
            <div className="space-y-3.5">
              {myApps.map((app, i) => {
                const j = app.job;
                if (!j) return <EmptyState key={app._id || i} compact title="Listing no longer available" />;
                const logoChar = getCompanyLogoChar(j.companyName);
                const isExpanded = expandedJobId === app._id;
                return (
                  <Card key={app._id || i} hover className="relative flex flex-col justify-between overflow-hidden">
                    <div>
                      {/* Company Logo Header */}
                      <div className="flex items-start gap-3.5 mb-4">
                        <div
                          className="w-11 h-11 rounded-xl flex items-center justify-center text-white font-bold text-sm flex-shrink-0"
                          style={{ background: 'var(--avatar-fill)' }}
                        >
                          {logoChar}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-[15px] font-bold text-[#0f172a] dark:text-white truncate">
                            {j.title}
                          </h3>
                          <p className="text-[13px] text-brand font-semibold truncate">
                            {j.companyName}
                          </p>
                        </div>
                      </div>

                      {/* Badges / Metadata */}
                      <div className="flex items-center gap-3.5 mb-3 text-[12px] text-muted-foreground flex-wrap font-semibold">
                        <span>Applied {new Date(app.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                        {j.location && (
                          <>
                            <span>•</span>
                            <span className="flex items-center gap-1">
                              <MapPin size={12} /> {j.location}
                            </span>
                          </>
                        )}
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Briefcase size={12} /> {j.type}
                        </span>
                      </div>

                      {/* Description */}
                      {j.description && !isExpanded && (
                        <p className="text-xs text-muted-foreground mb-3.5 line-clamp-2 leading-relaxed font-semibold">
                          {j.description}
                        </p>
                      )}

                      {/* Skills */}
                      {j.skills && !isExpanded && (
                        <div className="flex flex-wrap gap-1 mb-4">
                          {j.skills.split(',').slice(0, 3).map((s) => (
                            <Pill key={s} variant="muted">
                              {s.trim()}
                            </Pill>
                          ))}
                        </div>
                      )}

                      <button
                        aria-expanded={isExpanded}
                        onClick={() => setExpandedJobId(isExpanded ? null : app._id)}
                        className="mb-4 flex items-center gap-1 text-xs font-extrabold text-brand hover:underline transition-all select-none hover:translate-x-0.5"
                      >
                        {isExpanded ? (
                          <>
                            <span>Hide job details</span>
                            <ChevronUp size={13} strokeWidth={2.5} />
                          </>
                        ) : (
                          <>
                            <span>View job details</span>
                            <ChevronDown size={13} strokeWidth={2.5} />
                          </>
                        )}
                      </button>
                    </div>

                    {(app.mockScore != null || mockScore != null) && (
                      <div className="flex flex-wrap gap-2 items-center justify-between text-sm">
                        <span>{app.mockScore != null ? 'Shared mock interview average · ' + app.mockScore + '%' : 'Mock interview average not shared'}</span>
                        <button className="text-brand font-bold underline" disabled={!!sharing} onClick={() => toggleSharing(app)}>
                          {sharing === app._id ? 'Updating…' : app.mockScore != null ? 'Stop sharing' : 'Share ' + mockScore + '% with this employer'}
                        </button>
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2 items-center justify-between mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                      <div>
                        <span className="text-sm font-bold text-[#0f172a] dark:text-slate-200">
                          {j.salary || 'Salary not listed'}
                        </span>
                      </div>
                      <Pill variant={statusVariant(app.status)} size="sm">
                        {app.status}
                      </Pill>
                    </div>

                    <AnimatePresence initial={false}>
                      {isExpanded && <JobDetails job={j} />}
                    </AnimatePresence>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}
    </motion.div>
  );
}

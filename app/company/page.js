'use client';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorCard } from '@/components/ui/error-card';
import { CountUp } from '@/components/ui/count-up';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Briefcase, Users, Star, ClipboardList, Plus, Search, Building2, AlertCircle, ArrowRight, ArrowUpRight, TrendingUp, Sparkles } from 'lucide-react';
import { SkeletonCard, Skeleton } from '@/components/ui/skeleton-card';

const STATUS_STYLES = {
  shortlisted: { bg: 'bg-emerald-50 dark:bg-emerald-500/15', text: 'text-positive', border: 'border-emerald-200 dark:border-emerald-500/25' },
  rejected:    { bg: 'bg-red-50 dark:bg-red-500/15', text: 'text-negative', border: 'border-red-200 dark:border-red-500/25' },
  applied:     { bg: 'bg-slate-100 dark:bg-white/10', text: 'text-muted-foreground', border: 'border-slate-200 dark:border-white/10' },
  reviewed:    { bg: 'bg-amber-50 dark:bg-amber-500/15', text: 'text-caution', border: 'border-amber-200 dark:border-amber-500/25' },
};

export default function CompanyDashboard() {
  const [user, setUser] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [applicants, setApplicants] = useState([]);
  const [loading, setLoad] = useState(true);

  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    setLoadFailed(false);
    setLoad(true);
    Promise.all([
      fetch('/api/users/me', { credentials: 'include' }).then(r => r.json()),
      fetch('/api/company/jobs', { credentials: 'include' }).then(r => r.json()),
      fetch('/api/company/applicants', { credentials: 'include' }).then(r => r.json()),
    ]).then(([u, j, a]) => {
      if (!u.success || !j.success || !Array.isArray(j.jobs) || !a.success || !Array.isArray(a.applications)) return setLoadFailed(true);
      if (u.success) setUser(u.user);
      if (j.success) setJobs(j.jobs);
      if (a.success) setApplicants(a.applications);
    }).catch(() => setLoadFailed(true)).finally(() => setLoad(false));
  }, [attempt]);

  if (loadFailed) return <ErrorCard message="We couldn’t load the company dashboard." onRetry={() => setAttempt(n => n + 1)} />;
  if (loading) return (
    <div>
      <div className="page-header"><Skeleton className="h-8 w-64 mb-3" /><Skeleton className="h-4 w-80" /></div>
      <div className="bento-grid">
        {Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} className="col-3 h-28" />)}
        <SkeletonCard className="col-5 h-64" /><SkeletonCard className="col-7 h-64" />
      </div>
    </div>
  );

  const activeJobs = jobs.filter(j => j.isActive).length;
  const total = applicants.length;
  const shortlisted = applicants.filter(a => a.status === 'shortlisted').length;
  const recentApplicants = applicants.slice(0, 5);

  return (
    <div>
      {/* Page Header */}
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1>{user?.companyName || 'Company'}</h1>
          <p>Manage jobs, review candidates, and grow your team.</p>
        </div>
        <Link href="/company/jobs" className="btn-primary-v2">
          <Plus size={15} /> Post a job
        </Link>
      </div>

      {/* Bento Grid */}
      <div className="bento-grid">

        {/* Stats */}
        {[
          { value: activeJobs, label: 'Active Jobs', icon: Briefcase, color: '#3b82f6', bg: 'bg-[#eff6ff] dark:bg-blue-500/15' },
          { value: total, label: 'Applicants', icon: Users, color: '#22c55e', bg: 'bg-[#f0fdf4] dark:bg-green-500/15' },
          { value: shortlisted, label: 'Shortlisted', icon: Star, color: '#6c47ff', bg: 'bg-[#f0ecff] dark:bg-[rgba(108,71,255,0.15)]' },
          { value: jobs.length, label: 'Total Posted', icon: ClipboardList, color: '#3b82f6', bg: 'bg-[#eff6ff] dark:bg-blue-500/15' },
        ].map((s, i) => (
          <div key={i} className="bento-card col-3 stat-v2">
            <div className={`stat-v2-icon ${s.bg}`}>
              <s.icon size={22} color={s.color} strokeWidth={1.8} />
            </div>
            <div>
              <div className="stat-v2-value"><CountUp value={s.value} /></div>
              <div className="stat-v2-label">{s.label}</div>
            </div>
          </div>
        ))}

        {/* Quick Actions */}
        <div className="bento-card col-5 no-hover">
          <div className="section-header">
            <div className="section-title"><Sparkles size={16} color="#a855f7" /> Quick Actions</div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[
              { label: 'Post a New Job', href: '/company/jobs', icon: Plus, color: '#3b82f6', bg: 'bg-[#eff6ff] dark:bg-blue-500/15' },
              { label: 'Browse Candidates', href: '/company/candidates', icon: Search, color: '#22c55e', bg: 'bg-[#f0fdf4] dark:bg-green-500/15' },
              { label: 'Company Profile', href: '/company/profile', icon: Building2, color: '#a855f7', bg: 'bg-[#fdf2ff] dark:bg-[rgba(168,85,247,0.15)]' },
            ].map(a => (
              <Link key={a.label} href={a.href} className="flex items-center gap-3.5 p-3.5 px-4 rounded-xl border-[1.5px] border-slate-100 dark:border-white/5 hover:border-blue-200 dark:hover:border-blue-500/20 hover:bg-slate-50 dark:hover:bg-white/5 transition-all no-underline text-inherit">
                <div className={`w-[38px] h-[38px] rounded-[10px] flex items-center justify-center shrink-0 ${a.bg}`}>
                  <a.icon size={17} color={a.color} strokeWidth={2} />
                </div>
                <span className="flex-1 text-sm font-semibold text-slate-900 dark:text-slate-100">{a.label}</span>
                <ArrowRight size={15} className="text-slate-300 dark:text-slate-600" />
              </Link>
            ))}
          </div>

          {/* Profile notice */}
          {user && (!user.companyName || !user.companyDescription) && (
            <div className="mt-4 p-3.5 px-4 rounded-xl bg-amber-50 dark:bg-amber-500/10 border-[1.5px] border-amber-200 dark:border-amber-500/20">
              <div className="text-[13px] font-bold text-amber-900 dark:text-amber-300 mb-1.5 flex items-center gap-1.5">
                <AlertCircle size={14} /> Complete your profile
              </div>
              <div className="text-xs text-amber-700 dark:text-amber-400 leading-relaxed">
                Add company name and description to attract more candidates.
              </div>
            </div>
          )}
        </div>

        {/* Job Listings */}
        <div className="bento-card col-7 no-hover" style={{ padding: 0 }}>
          <div style={{ padding: '20px 24px' }}>
            <div className="section-header" style={{ marginBottom: 0 }}>
              <div className="section-title"><Briefcase size={16} color="#3b82f6" /> Job Listings</div>
              <Link href="/company/jobs" className="section-link">Manage <ArrowUpRight size={13} /></Link>
            </div>
          </div>
          {jobs.length === 0 ? (
            <EmptyState compact icon={Briefcase} title="No jobs posted yet" description="Post a job to start receiving applications.">
              <Link href="/company/jobs" className="btn-primary-v2"><Plus size={13} /> Post Job</Link>
            </EmptyState>
          ) : (
            <div>
              {jobs.slice(0, 5).map((j, i) => (
                <div key={j._id} className="list-item" style={{ padding: '14px 24px' }}>
                  <div className="w-10 h-10 rounded-xl bg-[#eff6ff] dark:bg-blue-500/15 flex items-center justify-center shrink-0">
                    <Briefcase size={16} color="#3b82f6" strokeWidth={2} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{j.title}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">{j.location || 'Remote'} · {j.type}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="text-lg font-extrabold text-info-strong">{j.applicants || 0}</div>
                    <div className="text-[11px] text-muted-foreground">applied</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Applicants */}
        {recentApplicants.length > 0 && (
          <div className="bento-card col-12 no-hover" style={{ padding: 0 }}>
            <div style={{ padding: '20px 24px' }}>
              <div className="section-header" style={{ marginBottom: 0 }}>
                <div className="section-title"><TrendingUp size={16} color="#22c55e" /> Recent Applicants</div>
                <Link href="/company/candidates" className="section-link">View all <ArrowUpRight size={13} /></Link>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 12, padding: '0 24px 24px' }}>
              {recentApplicants.map((a, i) => {
                const st = STATUS_STYLES[a.status] || STATUS_STYLES.applied;
                return (
                  <div key={a._id || i} className="p-4 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/5">
                    <div className="flex items-center gap-2.5 mb-2.5">
                      <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#3b82f6] to-[#a855f7] flex items-center justify-center text-[13px] font-bold text-white shrink-0">
                        {(a.name || a.student?.name || 'A').charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[13.5px] font-semibold text-slate-900 dark:text-slate-100 truncate">{a.name || a.student?.name || 'Applicant'}</div>
                        <div className="text-[11.5px] text-muted-foreground">{a.job?.title || 'Job'}</div>
                      </div>
                    </div>
                    <span className={`tag border capitalize ${st.bg} ${st.text} ${st.border}`}>{a.status}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

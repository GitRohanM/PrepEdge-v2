'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Users } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorCard } from '@/components/ui/error-card';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import { Applicant, useApplicants } from '@/components/company/applicants';
import { applicationStages, visibleApplicants } from '@/lib/hiring';

export default function CandidatesPage() {
  const params = useSearchParams();
  const { items, change, notice, loading, failed, retry } = useApplicants();
  const [stage, setStage] = useState('');
  const [score, setScore] = useState('');
  const [order, setOrder] = useState('recent');
  const [job, setJob] = useState(params.get('job') || '');

  if (failed) return <ErrorCard message="We couldn’t load your applicants." onRetry={retry} />;
  if (loading) return <SkeletonCard label="Loading applicants" />;

  const jobs = new Map(items.filter(a => a.job?._id).map(a => [a.job._id, a.job.title]));
  const filtered = visibleApplicants(items, { stage, job, score, order });
  const clear = () => { setStage(''); setScore(''); setJob(''); setOrder('recent'); };

  return (
    <div className="hiring-space">
      <header className="company-heading">
        <div>
          <h1>Candidates</h1>
          <p>Mock interview scores are averages shared by applicants. Changing a stage notifies the candidate.</p>
        </div>
      </header>
      <section className="candidate-filters card-base" aria-label="Filter applications">
        <div>
          <label>Job
            <select value={job} onChange={e => setJob(e.target.value)}>
              <option value="">All jobs</option>
              {job && !jobs.has(job) && <option value={job}>Selected job</option>}
              {Array.from(jobs, ([id, title]) => <option key={id} value={id}>{title}</option>)}
            </select>
          </label>
          <label>Stage
            <select value={stage} onChange={e => setStage(e.target.value)}>
              <option value="">All stages</option>
              {applicationStages.map(s => <option key={s} value={s}>
                {s.charAt(0).toUpperCase() + s.slice(1)} ({items.filter(a => a.status === s && (!job || a.job?._id === job)).length})
              </option>)}
            </select>
          </label>
          <label>Mock interview
            <select value={score} onChange={e => setScore(e.target.value)}>
              <option value="">All scores</option>
              <option value="0">Score shared</option>
              {[60, 70, 80, 90].map(n => <option key={n} value={n}>{n}% and above</option>)}
              <option value="missing">Not shared</option>
            </select>
          </label>
          <label>Sort by
            <select value={order} onChange={e => setOrder(e.target.value)}>
              <option value="recent">Newest first</option>
              <option value="high">Highest score</option>
              <option value="low">Lowest score</option>
            </select>
          </label>
        </div>
      </section>
      <div className="hiring-title">
        <h2><Users size={19} /> Applications ({filtered.length})</h2>
        {(stage || job || score || order !== 'recent') && <button onClick={clear}>Reset filters</button>}
      </div>
      <p className="hire-notice" role="status">{notice}</p>
      {!filtered.length ? <EmptyState icon={Users}
        title={items.length ? 'No matching applications' : 'No applications yet'}
        description={items.length ? 'Try another job, stage or score range.' : 'Applicants will appear here when they apply to your jobs.'} /> :
        <div className="candidate-grid">
          {filtered.map(app => <Applicant key={app._id} app={app} detailed change={change} />)}
        </div>}
    </div>
  );
}

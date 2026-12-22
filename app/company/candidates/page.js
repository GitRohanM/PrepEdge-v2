'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Search, Users } from 'lucide-react';
import { Applicant, stageLabel, useApplicants } from '@/components/company/applicants';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorCard } from '@/components/ui/error-card';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import { applicationStages, visibleApplicants } from '@/lib/hiring';

const all = { stage: '', score: '', job: '', order: 'recent' };

export default function CandidatesPage() {
  const params = useSearchParams();
  const { items, change, notice, loading, failed, retry } = useApplicants();
  const [filters, setFilters] = useState({ ...all, job: params.get('job') || '' });
  const { job } = filters;
  const field = name => ({ value: filters[name], onChange: event => setFilters({ ...filters, [name]: event.target.value }) });

  const jobs = new Map(items.filter(app => app.job?._id).map(app => [app.job._id, app.job.title]));
  const inJob = items.filter(app => !job || app.job?._id === job);
  const shown = visibleApplicants(items, filters);
  const filtered = Object.keys(all).some(name => filters[name] !== all[name]);

  return (
    <div className="tool-page connect-page">
      <header><div><h1>Candidates</h1><p>We tell candidates each time you move them to a new stage.</p></div></header>
      {failed ? <ErrorCard message="We couldn’t load your applicants." onRetry={retry} />
        : loading ? <SkeletonCard label="Loading applicants" />
        : !items.length ? <EmptyState icon={Users} title="No applications yet" description="Applicants appear here when they apply to your jobs." />
        : <>
          <div className="connect-filters">
            <label className="tool-field">Job<select {...field('job')}><option value="">All jobs</option>{job && !jobs.has(job) && <option value={job}>Selected job</option>}{Array.from(jobs, ([id, title]) => <option key={id} value={id}>{title}</option>)}</select></label>
            <label className="tool-field">Stage<select {...field('stage')}><option value="">All stages</option>{applicationStages.map(stage => <option key={stage} value={stage}>{stageLabel(stage)} ({inJob.filter(app => app.status === stage).length})</option>)}</select></label>
            <label className="tool-field">Practice average<select {...field('score')}><option value="">Any</option><option value="0">Shared</option>{[60, 70, 80, 90].map(score => <option key={score} value={score}>{score}% or more</option>)}<option value="missing">Not shared</option></select></label>
            <label className="tool-field">Sort by<select {...field('order')}><option value="recent">Newest first</option><option value="high">Highest score</option><option value="low">Lowest score</option></select></label>
          </div>
          <p className="connect-notice" role="status">{notice}</p>
          <div className="list-title">
            <h2>{shown.length} {shown.length === 1 ? 'application' : 'applications'}</h2>
            {filtered && <button type="button" onClick={() => setFilters(all)}>Clear filters</button>}
          </div>
          {shown.length ? <ul className="connect-list">{shown.map(app => <Applicant key={app._id} app={app} change={change} />)}</ul>
            : <EmptyState icon={Search} title="No matching applications" description="Try another job, stage or score." />}
        </>}
    </div>
  );
}

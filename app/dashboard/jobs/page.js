'use client';

import { useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Briefcase, Check, Plus, Search, X } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorCard } from '@/components/ui/error-card';
import { FormDialog } from '@/components/ui/form-dialog';
import { JobDetails } from '@/components/ui/job-details';
import RubberSegment from '@/components/ui/react-bits/RubberSegment';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import { LoadMore, usePagedList, useSettled } from '@/components/ui/use-paged-list';
import { problemClass } from '@/lib/demo/mode';
import { applicantStages as stages, applicationSteps, jobTypes, listingAge } from '@/lib/hiring/hiring';
import { sendJson } from '@/lib/send-json';
import '../connect.css';

const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

function Job({ job, when, children, action }) {
  const [open, setOpen] = useState(false);
  return (
    <li>
      <div className="connect-row">
        <div>
          <h2>{job.title}</h2>
          <p><b>{job.companyName}</b></p>
          <p className="connect-facts">{[job.location, job.type, job.salary || 'Salary not listed', when].filter(Boolean).map(fact => <span key={fact}>{fact}</span>)}</p>
          {children}
          <button type="button" className="connect-toggle" aria-expanded={open} onClick={() => setOpen(!open)}><Plus size={18} aria-hidden="true" /> {open ? 'Hide job details' : 'View job details'}</button>
        </div>
        <div className="connect-action">{action}</div>
      </div>
      <AnimatePresence initial={false}>{open && <JobDetails job={job} />}</AnimatePresence>
    </li>
  );
}

function Steps({ application }) {
  const steps = applicationSteps(application);
  const current = steps.findLast(({ done }) => done);
  return (
    <ol className="application-steps" aria-label="Where your application is">
      {steps.map(({ stage, done }) => (
        <li key={stage} data-stage={stage} data-done={done || undefined} aria-current={stage === current.stage ? 'step' : undefined}>
          <i aria-hidden="true">{done && (stage === 'rejected' ? <X size={14} strokeWidth={3} /> : <Check size={14} strokeWidth={3} />)}</i>
          <span>{stages[stage]}{!done && <span className="sr-only">, not yet</span>}</span>
        </li>
      ))}
    </ol>
  );
}

/** Runs one request. If the average changed meanwhile, the page shows the new number before anything is shared. */
async function withAverage(request, onAverage) {
  try {
    return await request();
  } catch (problem) {
    if (problem.data?.code === 'SCORE_CHANGED') onAverage(problem.data);
    throw problem;
  }
}

function Apply({ job, average, rounds, applied, onApplied, onAverage }) {
  const [message, setMessage] = useState('');
  const [shareScore, setShareScore] = useState(false);
  async function send() {
    const data = await withAverage(() => sendJson('/api/jobs/apply', 'POST', { jobId: job._id, message, shareScore, ...(shareScore && { shownScore: average }) }),
      changed => { setShareScore(false); onAverage(changed); });
    onApplied({ ...data.application, job });
  }
  return (
    <FormDialog trigger="Apply" triggerLabel={'Apply for ' + job.title} triggerClass="ink-button small" done={applied}
      title={job.title} description={`Your name and email go to ${job.companyName} with this application.`} action="Send application" busyAction="Sending…" onSubmit={send} onCancel={() => setShareScore(false)}>
      <label className="tool-field">Cover note <small>Optional</small>
        <textarea rows={5} maxLength={2000} value={message} onChange={event => setMessage(event.target.value)} />
      </label>
      {average != null && (
        <label className="check-field"><input type="checkbox" checked={shareScore} onChange={event => setShareScore(event.target.checked)} />
          <span><b>Share my practice average, {average}%</b> {rounds > 0 && `From ${rounds} ${rounds === 1 ? 'interview' : 'interviews'} scored by AI. `}This can include partially answered rounds. Sharing is optional. The company sees only the average, and you can hide it later.</span>
        </label>
      )}
    </FormDialog>
  );
}

function SharedScore({ application, average, onChange, onAverage }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const shared = application.mockScore != null;
  if (!shared && average == null && !error) return null;
  async function toggle() {
    setBusy(true);
    setError('');
    try {
      const data = await withAverage(() => sendJson('/api/jobs/apply', 'PUT', { appId: application._id, shareScore: !shared, ...(!shared && { shownScore: average }) }), onAverage);
      onChange(data.mockScore);
    } catch (problem) {
      setError(problem.message);
    }
    setBusy(false);
  }
  return (
    <>
      <p className="shared-score">{shared ? `This company can see your practice average of ${application.mockScore}%.` : 'Your practice average is hidden from this company.'}{' '}
        {(shared || average != null) && 'This average can include partially answered rounds. '}
        {(shared || average != null) && <button type="button" disabled={busy} onClick={toggle}>{busy ? 'Updating…' : shared ? 'Stop sharing' : `Share ${average}%`}</button>}
      </p>
      {error && <p className={problemClass(error)} role="alert">{error}</p>}
    </>
  );
}

function Withdraw({ application, onWithdrawn }) {
  const { title, companyName } = application.job;
  async function withdraw() {
    onWithdrawn((await sendJson('/api/jobs/apply', 'DELETE', { appId: application._id })).withdrawnAt);
  }
  return <FormDialog trigger="Withdraw" triggerLabel={'Withdraw your application for ' + title} triggerClass="connect-toggle" title="Withdraw your application?"
    description={`${companyName} will no longer see it, and the details you sent are erased. You can’t apply for this job again.`} action="Withdraw" busyAction="Withdrawing…" danger onSubmit={withdraw} />;
}

function Openings({ applications }) {
  const [query, setQuery] = useState('');
  const [type, setType] = useState('');
  const search = useSettled(query.trim());
  const params = new URLSearchParams({ ...(search && { search }), ...(type && { type }) });
  const list = usePagedList('/api/jobs?' + params, 'jobs');
  return (
    <>
      <div className="connect-filters">
        <label className="tool-field is-wide">Search<input type="search" placeholder="Role, company, skill or city" value={query} onChange={event => setQuery(event.target.value)} /></label>
        <label className="tool-field">Type<select value={type} onChange={event => setType(event.target.value)}><option value="">All types</option>{jobTypes.map(name => <option key={name}>{name}</option>)}</select></label>
      </div>
      {list.status === 'failed' ? <ErrorCard message="We couldn’t load the job openings." onRetry={list.retry} />
        : list.status === 'loading' ? <SkeletonCard label="Loading jobs" />
        : !list.items.length ? (search || type
          ? <EmptyState icon={Search} title="No matching jobs" description="Try a different search or job type." />
          : <EmptyState icon={Briefcase} title="No openings right now" description="Listings stay up for 15 days, so check back soon." />)
        : <>
          <ul className="connect-list">
            {list.items.map(job => (
              <Job key={job._id} job={job} when={listingAge(job)}
                action={applications.status !== 'loading' && <Apply job={job} average={applications.data?.mockScore} rounds={applications.data?.scoredRounds} applied={applications.data?.applied?.[job._id]} onAverage={applications.updateAverage} onApplied={saved => { applications.setItems(all => [saved, ...all]); applications.mark(job._id, 'Applied'); }} />} />
            ))}
          </ul>
          <LoadMore list={list} label="Show more jobs" />
        </>}
    </>
  );
}

function Applications({ applications, onBrowse }) {
  const { items, data, setItems, status, retry } = applications;
  if (status === 'failed') return <ErrorCard message="We couldn’t load your applications." onRetry={retry} />;
  if (status === 'loading') return <SkeletonCard label="Loading your applications" />;
  if (!items.length) return <EmptyState icon={Briefcase} title="No applications yet" description="Jobs you apply for will appear here."><button type="button" className="ink-button small" onClick={onBrowse}>See openings</button></EmptyState>;
  const change = (item, changes) => setItems(all => all.map(row => row._id === item._id ? { ...row, ...changes } : row));
  const shared = item => <SharedScore application={item} average={item.job && data?.mockScore} onAverage={applications.updateAverage} onChange={mockScore => change(item, { mockScore })} />;
  return (
    <><ul className="connect-list">
      {items.map(item => item.job ? (
        <Job key={item._id} job={item.job} when={item.createdAt && 'Applied ' + day.format(new Date(item.createdAt))} action={item.withdrawnAt && <b className="stage">Withdrawn</b>}>
          {item.withdrawnAt ? <p className="shared-score">You withdrew this application, so the details you sent were erased.</p>
            : <><Steps application={item} />{shared(item)}<Withdraw application={item} onWithdrawn={withdrawnAt => { change(item, { withdrawnAt, mockScore: null }); applications.mark(item.job._id, 'Withdrawn'); }} /></>}
        </Job>
      ) : (
        <li key={item._id}>
          <div className="connect-row">
            <div>
              {item.removedJob ? <><h2>{item.removedJob.title}</h2>{item.removedJob.companyName && <p><b>{item.removedJob.companyName}</b></p>}<p>The company removed this job, so the details you sent were erased.</p></> : <p>This listing was removed.</p>}
              {item.mockScore != null && shared(item)}
            </div>
            <b className="stage" data-stage={item.status}>{stages[item.status] || item.status}</b>
          </div>
        </li>
      ))}
    </ul><LoadMore list={applications} label="Show older applications" /></>
  );
}

export default function JobBoardPage() {
  const list = usePagedList('/api/jobs/apply', 'applications');
  const updateAverage = ({ mockScore, scoredRounds }) => list.setData(data => ({ ...data, mockScore, scoredRounds }));
  const mark = (job, state) => list.setData(data => ({ ...data, applied: { ...data?.applied, [job]: state } })); // on the board
  const applications = { ...list, updateAverage, mark };
  const [view, setView] = useState('openings');
  return (
    <div className="tool-page connect-page">
      <header><div><h1>Jobs</h1><p>Openings posted by companies on PrepEdge.</p></div></header>
      <RubberSegment className="view-switch" label="Show" value={view} onChange={setView}
        items={[['openings', 'Openings'], ['applications', 'Your applications' + (applications.total > 0 ? ` (${applications.total})` : '')]]} />
      {view === 'openings' ? <Openings applications={applications} /> : <Applications applications={applications} onBrowse={() => setView('openings')} />}
    </div>
  );
}

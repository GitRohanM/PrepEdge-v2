'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AnimatePresence } from 'framer-motion';
import { ArrowLeft, Briefcase, Plus } from 'lucide-react';
import { ListingFacts } from '@/components/company/overview';
import { DemoNote } from '@/components/demo/DemoNote';
import { DEMO, problemClass } from '@/lib/demo/mode';
import { Confirm } from '@/components/practice/Confirm';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorCard } from '@/components/ui/error-card';
import { JobDetails } from '@/components/ui/job-details';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import { useWorkspaceUser } from '@/components/layout/DashboardShell';
import { useWorkspaceList } from '@/components/ui/use-workspace-list';
import { jobTypes, listingState } from '@/lib/hiring/hiring';
import { sendJson } from '@/lib/send-json';

const blank = { title: '', location: '', type: 'Full-time', skills: '', description: '', salary: '' };
const outline = 'What you’ll do\n- \n\nWhat you need\n- \n\nWhat we offer\n- ';
const save = (method, body) => sendJson('/api/company/jobs', method, body);

/** `source` is a draft to finish, or an ended job to copy into a new listing. */
function JobForm({ source, onSaved, onClose }) {
  const draftId = source?.isDraft ? source._id : undefined;
  const [start] = useState(() => Object.fromEntries(Object.keys(blank).map(name => [name, source?.[name] || blank[name]])));
  const [form, setForm] = useState(start);
  const [saving, setSaving] = useState('');
  const [error, setError] = useState('');
  const [leaving, setLeaving] = useState(false);
  const heading = useRef(null);
  const waiting = useWorkspaceUser()?.isApprovedCompany === false;
  const field = name => ({ value: form[name], onChange: event => setForm({ ...form, [name]: event.target.value }) });
  const changed = Object.keys(blank).some(name => form[name] !== start[name]);

  useEffect(() => { heading.current?.focus(); }, []);

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    const isDraft = waiting || event.nativeEvent.submitter?.value === 'draft';
    setSaving(isDraft ? 'draft' : 'publish');
    setError('');
    try {
      const { job } = await save(draftId ? 'PUT' : 'POST', { ...form, id: draftId, isDraft });
      onSaved(job, isDraft ? 'Draft saved. Only you can see it.' : `${job.title} is published for 15 days.`);
    } catch (problem) {
      setError(problem.message);
      setSaving('');
    }
  }

  return (
    <div className="tool-page connect-page account-page">
      <button type="button" className="back-link" disabled={!!saving} onClick={() => changed ? setLeaving(true) : onClose()}><ArrowLeft size={18} aria-hidden="true" /> All jobs</button>
      <h1 ref={heading} tabIndex={-1}>{draftId ? 'Finish your draft' : 'Post a job'}</h1>
      {waiting && <p className="connect-notice">An admin needs to approve your company before your jobs go public. You can save drafts now and publish them afterwards.</p>}
      <DemoNote>Posting is switched off in the demo.</DemoNote>
      <form className="profile-form job-form" onSubmit={submit}>
        <fieldset disabled={!!saving}>
          <label className="tool-field">Job title<input required maxLength={120} {...field('title')} /></label>
          <label className="tool-field">Type<select {...field('type')}>{jobTypes.map(type => <option key={type}>{type}</option>)}</select></label>
          <label className="tool-field">Location <small>Leave empty for remote</small><input maxLength={120} {...field('location')} /></label>
          <label className="tool-field">Salary <small>Optional</small><input maxLength={80} placeholder="₹8–12 LPA" {...field('salary')} /></label>
          <label className="tool-field is-wide">Skills <small>Separated by commas</small><input maxLength={300} {...field('skills')} /></label>
          <label className="tool-field is-wide">Description<textarea rows={11} maxLength={6000} {...field('description')} /></label>
          {!form.description && <button type="button" className="see-all is-wide" onClick={() => setForm({ ...form, description: outline })}>Start with an outline</button>}
        </fieldset>
        {error && <p className={problemClass(error)} role="alert">{error}</p>}
        <div className="job-buttons">
          {!waiting && <button type="submit" className="ink-button" disabled={!!saving || DEMO}>{saving === 'publish' ? 'Publishing…' : 'Publish job'}</button>}
          <button type="submit" value="draft" className={waiting ? 'ink-button' : 'ink-button outline-button'} disabled={!!saving || DEMO}>{saving === 'draft' ? 'Saving…' : 'Save draft'}</button>
        </div>
      </form>
      {leaving && <Confirm title="Leave without saving?" text="Your changes to this job will be lost." action="Leave" onClose={() => setLeaving(false)} onConfirm={onClose} />}
    </div>
  );
}

function Job({ job, onOpen, onAsk }) {
  const [open, setOpen] = useState(false);
  const state = listingState(job);
  return (
    <li>
      <div className="connect-row">
        <div>
          <h2>{job.title}</h2>
          <p className="connect-facts">{[job.location, job.type, job.salary].filter(Boolean).map(fact => <span key={fact}>{fact}</span>)}</p>
          <p className="connect-facts"><ListingFacts job={job} />{!job.isDraft && <Link href={'/company/candidates?job=' + job._id}>{job.applicants || 0} {job.applicants === 1 ? 'applicant' : 'applicants'}</Link>}</p>
          <button type="button" className="connect-toggle" aria-expanded={open} onClick={() => setOpen(!open)}><Plus size={18} aria-hidden="true" /> {open ? 'Hide job details' : 'View job details'}</button>
        </div>
        <div className="applicant-actions">
          {state === 'Draft' && <button type="button" className="ink-button small" aria-label={'Edit draft ' + job.title} onClick={() => onOpen(job)}>Edit draft</button>}
          {state === 'Closed' && <button type="button" className="ink-button small outline-button" aria-label={'Post again ' + job.title} onClick={() => onOpen(job)}>Post again</button>}
          {state === 'Active' && <button type="button" className="ink-button small outline-button" aria-label={'Close job ' + job.title} onClick={() => onAsk('close', job)}>Close job</button>}
          <button type="button" className="see-all" aria-label={'Delete ' + job.title} onClick={() => onAsk('delete', job)}>Delete</button>
        </div>
      </div>
      <AnimatePresence initial={false}>{open && <JobDetails job={job} />}</AnimatePresence>
    </li>
  );
}

export default function JobsPage() {
  const params = useSearchParams();
  const { items, setItems, loading, failed, retry } = useWorkspaceList('/api/company/jobs', 'jobs');
  const [editing, setEditing] = useState(params.get('new') === '1' ? {} : null); // a job to start from, or {} for a new one
  const [asking, setAsking] = useState(null); // { action, job }
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  function put(job, message) {
    setItems(all => [job, ...all.filter(item => item._id !== job._id)]);
    setNotice(message);
    setEditing(null);
  }

  async function confirmed({ action, job }) {
    setNotice('');
    setError('');
    try {
      if (action === 'close') return put((await save('PUT', { id: job._id, close: true })).job, `${job.title} is closed to new applications.`);
      await save('DELETE', { id: job._id });
      setItems(all => all.filter(item => item._id !== job._id));
      setNotice(`${job.title} is deleted.`);
    } catch (problem) {
      setError(problem.message);
    }
  }

  function open(source) {
    setNotice('');
    setError('');
    setEditing(source);
  }

  // Saving puts the job into the list, so the list has to arrive first.
  if (editing && !loading && !failed) return <JobForm source={editing} onSaved={put} onClose={() => setEditing(null)} />;
  return (
    <div className="tool-page connect-page">
      <header>
        <div><h1>Jobs</h1><p>Published jobs take applications for 15 days. Drafts stay private.</p></div>
        <button type="button" className="ink-button" onClick={() => open({})}>Post a job</button>
      </header>
      <p className="connect-notice" role="status">{notice}</p>
      {error && <p className={problemClass(error)} role="alert">{error}</p>}
      {failed ? <ErrorCard message="We couldn’t load your jobs." onRetry={retry} />
        : loading ? <SkeletonCard label="Loading your jobs" />
        : !items.length ? <EmptyState icon={Briefcase} title="No jobs yet" description="Post your first one, or save a draft to finish later." />
        : <ul className="connect-list">{items.map(job => <Job key={job._id} job={job} onOpen={open} onAsk={(action, target) => setAsking({ action, job: target })} />)}</ul>}
      {asking && <Confirm onClose={() => setAsking(null)} onConfirm={() => confirmed(asking)}
        {...(asking.action === 'close'
          ? { title: `Close ${asking.job.title}?`, text: 'It stops taking applications. You keep the ones you have.', action: 'Close job' }
          : { title: `Delete ${asking.job.title}?`, text: asking.job.applicants ? 'Its applications go too, and the details applicants sent are erased. To keep them, close the job instead. You can’t undo this.' : 'You can’t undo this.', action: 'Delete job' })} />}
    </div>
  );
}

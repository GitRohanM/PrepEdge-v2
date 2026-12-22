'use client';

import { useState } from 'react';
import { Confirm } from '@/components/practice/Confirm';
import { useWorkspaceList } from '@/components/ui/use-workspace-list';
import { BOOKING_ZONE } from '@/lib/booking-time';
import { applicationStages } from '@/lib/hiring';
import { sendJson } from '@/lib/send-json';

const day = new Intl.DateTimeFormat('en-GB', { timeZone: BOOKING_ZONE, day: 'numeric', month: 'short', year: 'numeric' });
export const stageLabel = stage => stage.charAt(0).toUpperCase() + stage.slice(1);

export function useApplicants() {
  const list = useWorkspaceList('/api/company/applicants', 'applications');
  const [notice, setNotice] = useState('');

  async function change(app, status) {
    setNotice('');
    await sendJson('/api/company/applicants', 'PUT', { appId: app._id, status, previousStatus: app.status });
    list.setItems(items => items.map(row => row._id !== app._id ? row : {
      ...row, status, stagesReached: [...new Set([...(row.stagesReached || []), row.status, status])],
    }));
    setNotice(`${app.name || 'Applicant'} is now marked ${status}.`);
  }

  return { ...list, notice, change };
}

/** One application. The candidate hears about every stage change, so final ones ask first. */
export function Applicant({ app, change }) {
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState('');
  const [error, setError] = useState('');
  const name = app.name || 'Applicant';
  const role = app.job?.title || 'Job unavailable';
  const open = !['hired', 'rejected'].includes(app.status);

  async function update(status) {
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      await change(app, status);
    } catch (problem) {
      setError(problem.message);
    }
    setBusy(false);
  }
  const choose = status => ['hired', 'rejected'].includes(status) ? setAsking(status) : update(status);

  return (
    <li>
      <article className="connect-row" aria-label={`${name}, ${role}`} aria-busy={busy}>
        <div>
          <h3>{name}</h3>
          <p className="connect-facts"><b>{role}</b>{app.createdAt && <span>Applied {day.format(new Date(app.createdAt))}</span>}
            {app.email && <a href={'mailto:' + app.email}>{app.email}</a>}</p>
          <p className="practice-average">Practice average {app.mockScore == null ? <span>Not shared</span> : <strong>{app.mockScore}%</strong>}</p>
          {app.message && <p className="cover-note">{app.message}</p>}
          {error && <p className="form-error" role="alert">{error}</p>}
        </div>
        <div className="applicant-actions">
          <select aria-label={'Stage for ' + name} value={app.status} disabled={busy} onChange={event => choose(event.target.value)}>
            {applicationStages.map(stage => <option key={stage} value={stage}>{stageLabel(stage)}</option>)}
          </select>
          {['applied', 'reviewed'].includes(app.status) && <button type="button" className="ink-button small" disabled={busy} aria-label={`Shortlist ${name} for ${role}`} onClick={() => update('shortlisted')}>Shortlist</button>}
          {open && <button type="button" className="ink-button small outline-button" disabled={busy} aria-label={`Reject ${name} for ${role}`} onClick={() => choose('rejected')}>Reject</button>}
        </div>
      </article>
      {asking && <Confirm title={asking === 'hired' ? `Mark ${name} as hired?` : `Reject ${name}?`} text={`This is for ${role}. We’ll tell them straight away.`}
        action={asking === 'hired' ? 'Mark as hired' : 'Reject applicant'} onClose={() => setAsking('')} onConfirm={() => update(asking)} />}
    </li>
  );
}

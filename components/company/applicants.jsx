'use client';

import { useEffect, useRef, useState } from 'react';
import { Confirm } from '@/components/practice/Confirm';
import { usePagedList } from '@/components/ui/use-paged-list';
import { problemClass } from '@/lib/demo/mode';
import { BOOKING_ZONE } from '@/lib/bookings/booking-time';
import { afterMove, applicationStages } from '@/lib/hiring/hiring';
import { sendJson } from '@/lib/send-json';

const day = new Intl.DateTimeFormat('en-GB', { timeZone: BOOKING_ZONE, day: 'numeric', month: 'short', year: 'numeric' });
export const stageLabel = stage => stage.charAt(0).toUpperCase() + stage.slice(1);

const FEW = 5;

/** The applicants that match the filters, and `summary` with the numbers that are about all of them. */
export function useApplicants({ stage = '', ...filters } = {}) {
  const params = new URLSearchParams(Object.entries({ stage, ...filters }).filter(([, value]) => value));
  const url = '/api/company/applicants?' + params;
  const list = usePagedList(url, 'applications');
  const [notice, setNotice] = useState(null);
  const view = useRef(0);
  useEffect(() => { view.current++; }, [url]);

  async function change(app, status) {
    const startedIn = view.current;
    setNotice(null);
    await sendJson('/api/company/applicants', 'PUT', { appId: app._id, status, previousStatus: app.status });
    // Even returning to the same filters can load a snapshot taken before this save.
    if (startedIn !== view.current) {
      list.retry();
      return;
    }
    const moved = { ...app, status, stagesReached: [...new Set([...(app.stagesReached || []), app.status, status])] };
    list.setData(data => ({ ...data, summary: afterMove(data.summary, app, status) }));
    // Somebody who left the chosen stage leaves the list too.
    list.setItems(items => stage && stage !== status ? items.filter(row => row._id !== app._id) : items.map(row => row._id === app._id ? moved : row));
    setNotice({ url, text: `${app.name || 'Applicant'} is now marked ${status}.` });
  }

  // Working through a stage empties the list, so the next ones move up by themselves.
  const { items, hasMore, status, more } = list;
  useEffect(() => {
    if (status === 'ready' && hasMore && items.length < FEW) more();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `more` is new each time, and it reads the same list
  }, [status, hasMore, items.length]);

  return { ...list, summary: list.data?.summary, notice: notice?.url === url ? notice.text : '', change };
}

/** What the averages in a list mean, if it shows any. */
export const AverageNote = ({ items }) => items.some(({ mockScore }) => mockScore != null)
  && <p className="average-note">Applicants choose to share their practice average. It may include partially answered rounds.</p>;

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
          {error && <p className={problemClass(error)} role="alert">{error}</p>}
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

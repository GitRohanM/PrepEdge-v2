import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { useWorkspaceList } from '@/components/ui/use-workspace-list';
import { applicationStages, initials } from '@/lib/hiring';
import { BOOKING_ZONE } from '@/lib/booking-time';

const appliedAt = new Intl.DateTimeFormat('en-IN', {
  timeZone: BOOKING_ZONE, day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
});
const label = status => status.charAt(0).toUpperCase() + status.slice(1);

export function useApplicants() {
  const list = useWorkspaceList('/api/company/applicants', 'applications');
  const [notice, setNotice] = useState('');

  async function change(app, status) {
    setNotice('');
    let data;
    try {
      const response = await fetch('/api/company/applicants', {
        method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appId: app._id, status, previousStatus: app.status }),
      });
      data = await response.json();
    } catch {
      throw new Error('Could not reach PrepEdge. Please try again.');
    }
    if (!data?.success) throw new Error(data?.message || 'Could not update the application. Please try again.');
    list.setItems(items => items.map(row => row._id !== app._id ? row : {
      ...row, status, stagesReached: [...new Set([...(row.stagesReached || []), row.status, status])],
    }));
    setNotice(`${app.name || 'Candidate'} · ${app.job?.title || 'Application'} · ${label(status)}`);
  }

  return { ...list, notice, change };
}

function Score({ value }) {
  return (
    <div className="mock-result" data-shared={value != null}>
      {value != null && <svg viewBox="0 0 36 36" width="35" height="35" aria-hidden="true">
        <circle cx="18" cy="18" r="15" />
        <circle cx="18" cy="18" r="15" pathLength="100" strokeDasharray={`${value} 100`} />
      </svg>}
      <div>Mock interview<strong>{value == null ? 'Not shared' : value + '%'}</strong></div>
    </div>
  );
}

export function Applicant({ app, change, detailed = false }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const name = app.name || 'Applicant';
  const role = app.job?.title || 'Job unavailable';
  const applied = app.createdAt && new Date(app.createdAt);
  const short = ['applied', 'reviewed'].includes(app.status);
  const reject = !['rejected', 'hired'].includes(app.status);

  async function update(status) {
    if (busy || app.status === status) return;
    if (status === 'rejected' && !window.confirm(`Reject ${name} for ${role}? The candidate will be notified.`)) return;
    setError('');
    setBusy(true);
    try {
      await change(app, status);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="applicant" aria-label={`${name} · ${role}`} aria-busy={busy}>
      <div className="applicant-main">
        <div className="applicant-person">
          <span className="candidate-initials" aria-hidden="true">{initials(name)}</span>
          <div><h3>{name}</h3><p>{role}</p></div>
        </div>
        <Score value={app.mockScore} />
      </div>
      {detailed && <>
        <div className="applicant-meta">
          {app.email && <a href={`mailto:${app.email}`}>{app.email}</a>}
          {applied && Number.isFinite(+applied) && <time dateTime={app.createdAt}>Applied {appliedAt.format(applied)} IST</time>}
        </div>
        {app.message && <p className="applicant-note">{app.message}</p>}
      </>}
      <div className="applicant-controls">
        {detailed ?
          <select aria-label={`Application status for ${name}`} value={app.status} disabled={busy}
            onChange={e => update(e.target.value)}>
            {applicationStages.map(stage => <option key={stage} value={stage}>{label(stage)}</option>)}
          </select> :
          <span className="hire-chip" data-state={app.status}>{label(app.status)}</span>}
        <div className="candidate-actions">
          {busy && <small role="status">Updating…</small>}
          {short && <button type="button" className="ink-button small" disabled={busy}
            aria-label={`Shortlist ${name} for ${role}`} onClick={() => update('shortlisted')}>
            <Check size={15} /> Shortlist
          </button>}
          {reject && <button type="button" className="outline-button" disabled={busy}
            aria-label={`Reject ${name} for ${role}`} onClick={() => update('rejected')}>
            <X size={15} /> Reject
          </button>}
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
    </article>
  );
}

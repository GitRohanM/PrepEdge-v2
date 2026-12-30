'use client';

import { useState, useSyncExternalStore } from 'react';
import { ArrowLeft, ArrowRight, LoaderCircle } from 'lucide-react';
import { InterviewRoom } from '@/components/landing/InterviewRoom';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { clearDrafts } from '@/components/practice/round';
import { dashboardPath } from '@/lib/accounts/dashboard-path';
import { DEMO_ROLES, MAIN_SITE, SAMPLE_SCORES } from '@/lib/demo/mode';
import { sendJson } from '@/lib/send-json';
import '@/app/landing.css';

const PRACTICE = '/dashboard/interview';
const Busy = () => <LoaderCircle size={19} className="animate-spin" aria-label="Opening" />;
const subscribe = () => () => {};

export function DemoEntry() {
  // The server HTML is visible before React has attached the click handlers.
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const [opening, setOpening] = useState(''); // the role, or the page of a shortcut
  const [preview, setPreview] = useState(null); // null, then true, and false after leaving it
  const [error, setError] = useState('');
  const disabled = !ready || !!opening;

  async function open(role, page) {
    if (disabled) return;
    setOpening(page || role);
    setError('');
    try {
      const { user } = await sendJson('/api/auth/demo', 'POST', { role });
      clearDrafts(); // an unfinished answer belongs to the previous visit
      // A full page load, so nothing from the previous role stays on screen.
      window.location.assign(page || dashboardPath(user));
    } catch (problem) {
      setError(problem.message);
      setOpening('');
    }
  }

  if (preview) return <main className="room-theme demo-preview"><InterviewRoom seated signupHref={MAIN_SITE + '/signup'} onLeave={() => setPreview(false)} /></main>;

  const comparison = PRACTICE + '?show=comparison';
  return (
    <AuthLayout back={<a className="text-link inline-flex items-center gap-2 mb-4" href={MAIN_SITE}><ArrowLeft size={17} aria-hidden="true" /> Back to PrepEdge</a>} title="Try PrepEdge" subtitle="No sign-up. Everyone and everything you’ll see is made up.">
      <div className="demo-shortcuts">
        <button type="button" className="ink-button" disabled={disabled} aria-describedby="comparison-note" onClick={() => open('student', comparison)}>
          View a sample comparison {opening === comparison ? <Busy /> : <ArrowRight size={19} aria-hidden="true" />}
        </button>
        <p id="comparison-note" className="relative">
          <span className={ready ? undefined : 'invisible'}>One question, answered twice: {SAMPLE_SCORES[0]} points, then {SAMPLE_SCORES[1]}.</span>
          {!ready && <span role="status" className="absolute inset-0">Loading demo…</span>}
        </p>
        <button type="button" className="outline-button" disabled={disabled} autoFocus={preview === false} onClick={() => setPreview(true)}>Preview 3 questions</button>
        <button type="button" className="outline-button" disabled={disabled} onClick={() => open('student', PRACTICE)}>Try an interview {opening === PRACTICE && <Busy />}</button>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <h2 className="demo-choose">Or look around as</h2>
      <div className="role-options demo-roles">
        {DEMO_ROLES.map(({ role, name, detail }) => (
          <button key={role} type="button" disabled={disabled} onClick={() => open(role)}>
            <span><b>{name}</b><small>{detail}</small></span>
            {opening === role ? <Busy /> : <ArrowRight size={19} aria-hidden="true" />}
          </button>
        ))}
      </div>
      <p className="form-switch">Please don’t type personal details here. Want to keep your progress? <a className="text-link" href={MAIN_SITE + '/signup'}>Create a free account</a></p>
    </AuthLayout>
  );
}

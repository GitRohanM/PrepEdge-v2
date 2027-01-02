'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorCard } from '@/components/ui/error-card';
import { ProgressBar } from '@/components/ui/ProgressBar';
import SpringCheck from '@/components/ui/react-bits/SpringCheck';
import { usePlanTicks } from '@/components/student/use-plan-ticks';
import LatticeLoader from '@/components/ui/react-bits/LatticeLoader';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import { PRACTICE_ROLES } from '@/lib/practice/practice-roles';
import { coversToday } from '@/lib/practice/student-progress';
import { resourceUrl } from '@/lib/learning/study-resources';
import { fetchWithSession } from '@/lib/fetch-with-session';
import { topicName } from '@/lib/wording';
import '../tools.css';

const about = {
  'Frontend Engineer': 'Interfaces, React, browser APIs and styling', 'Backend Engineer': 'Servers, databases, APIs and scaling',
  'Full Stack Developer': 'Both the interface and the server', 'Data Scientist': 'Data, models, statistics and Python',
  'ML Engineer': 'Neural networks, language models and tuning', 'DevOps Engineer': 'Pipelines, containers and cloud systems',
  'Android Developer': 'Kotlin, app architecture and Google Play', 'System Design': 'Large systems, trade-offs and scale',
};
const ROLES = PRACTICE_ROLES.map(role => [role, about[role]]);
const isListed = role => ROLES.some(([name]) => name.toLowerCase() === role.toLowerCase());

function RolePicker({ current, hasPlan, error, onCreate, onCancel }) {
  const [choice, setChoice] = useState(ROLES.find(([name]) => name.toLowerCase() === current.toLowerCase())?.[0] || 'other');
  const [other, setOther] = useState(isListed(current) ? '' : current);
  const role = choice === 'other' ? other.trim() : choice;
  return (
    <form className="role-picker" onSubmit={event => { event.preventDefault(); if (role) onCreate(role); }}>
      <fieldset>
        <legend>Which role are you preparing for?</legend>
        <div>
          {[...ROLES, ['other', 'Type any role you like']].map(([name, detail]) => (
            <label key={name}>
              <input type="radio" name="role" checked={choice === name} onChange={() => setChoice(name)} />
              <span><b>{name === 'other' ? 'Another role' : name}</b>{detail}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {choice === 'other' && <label className="tool-field">Role name<input required maxLength={80} value={other} placeholder="For example, iOS Developer" onChange={event => setOther(event.target.value)} /></label>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <p>We use your last five interviews to choose topics. This also becomes the target role in your profile.{hasPlan && ' Your current plan and its ticks will be replaced.'}</p>
      <div>
        <button type="submit" className="ink-button" disabled={!role}>Create my plan</button>
        {hasPlan && <button type="button" className="ink-button outline-button" onClick={onCancel}>Keep my current plan</button>}
      </div>
    </form>
  );
}

function Plan({ plan, ticks, role, onChange }) {
  const { isDone, count, tick, error } = ticks;
  const total = (plan.weekPlan || []).reduce((sum, day) => sum + (day.tasks?.length || 0), 0);
  return (
    <>
      <section className="plan-band">
        <div>
          <h1>Your plan for the week</h1>
          <p>Preparing for {role}.{plan.estimatedReadyDate && <> Estimated readiness: {plan.estimatedReadyDate}</>}</p>
          {total > 0 && <div className="plan-progress"><p><b>{count} of {total}</b> tasks done</p>
            <ProgressBar label="Tasks done" value={Math.round(100 * count / total)} color="var(--voice)" /></div>}
          <button type="button" className="ink-button light-button" onClick={onChange}>Make a new plan</button>
        </div>
        {plan.priorityTopics?.length > 0 && <div><h2>Focus on these</h2><ul>{plan.priorityTopics.map((topic, i) => <li key={i}>{topicName(topic)}</li>)}</ul></div>}
      </section>
      {error && <p className="form-error" role="alert">{error}</p>}
      <ol className="plan-days">
        {(plan.weekPlan || []).map((day, i) => {
          const today = coversToday(day.day);
          return (
            <li key={i} aria-current={today ? 'date' : undefined}>
              <p>{day.day}{today && <b>Today</b>}</p>
              <div>
                <h2>{day.focus}</h2>
                <ul>{day.tasks?.map((task, j) => <li key={j}><SpringCheck label={task} checked={isDone(i, j)} onChange={ticked => tick(i, j, task, ticked)} /></li>)}</ul>
                {day.resources?.length > 0 && (
                  <p className="plan-resources"><span className="sr-only">Resources:</span>
                    {day.resources.map((name, j) => {
                      const url = resourceUrl(name);
                      return url.startsWith('/') ? <Link key={j} href={url}>{name}</Link> : <a key={j} href={url} target="_blank" rel="noreferrer">{name}</a>;
                    })}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </>
  );
}

export default function StudyPlanPage() {
  // view: checking, locked, no-sessions, choosing, creating, plan or failed
  const [view, setView] = useState('checking');
  const [plan, setPlan] = useState(null);
  const ticks = usePlanTicks(plan); // here, so they stay while the student looks at the roles
  const [role, setRole] = useState('');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetchWithSession('/api/users/study-plan', { credentials: 'include', signal: controller.signal })
      .then(async response => ({ locked: response.status === 402, data: await response.json() }))
      .then(({ locked, data }) => {
        if (controller.signal.aborted) return;
        if (locked) return setView('locked');
        if (!data.success) {
          setError(data.message || '');
          return setView('failed');
        }
        setRole(data.currentRole || '');
        setPlan(data.plan || null);
        setView(data.plan ? 'plan' : data.hasSessions ? 'choosing' : 'no-sessions');
      })
      .catch(() => { if (!controller.signal.aborted) setView('failed'); });
    return () => controller.abort();
  }, [attempt]);

  async function create(nextRole) {
    setView('creating');
    setError('');
    try {
      const response = await fetchWithSession('/api/users/study-plan', {
        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role: nextRole }),
      });
      const data = await response.json();
      if (response.status === 402) return setView('locked');
      if (!data.success || !data.plan) throw new Error(data.message);
      setPlan(data.plan);
      setRole(nextRole);
      setView('plan');
    } catch (problem) {
      setError(problem.message || 'We couldn’t create your plan. Please try again.');
      setView('choosing');
    }
  }

  if (view === 'plan') return <div className="tool-page"><Plan plan={plan} ticks={ticks} role={role} onChange={() => setView('choosing')} /></div>;
  return (
    <div className="tool-page">
      <h1>Study plan</h1>
      <p className="tool-lead">A seven-day plan built around your weakest interview skills.</p>
      {view === 'checking' && <SkeletonCard label="Loading your study plan" />}
      {view === 'creating' && <><p role="status" className="tool-wait"><LatticeLoader label="Reviewing your interviews and planning your week…" /></p><SkeletonCard label="Creating your study plan" /></>}
      {view === 'failed' && <ErrorCard message={error || 'We couldn’t load your study plan.'} onRetry={() => { setError(''); setView('checking'); setAttempt(n => n + 1); }} />}
      {view === 'locked' && <EmptyState title="Study plans are part of Pro" description="Upgrade to get a weekly plan based on your own interview results."><Link className="ink-button small" href="/dashboard/billing">See plans</Link></EmptyState>}
      {view === 'no-sessions' && <EmptyState title="Finish one interview first" description="Your plan is based on how you answer, so it needs at least one completed round."><Link className="ink-button small" href="/dashboard/interview">Set up an interview</Link></EmptyState>}
      {view === 'choosing' && <RolePicker current={role} hasPlan={Boolean(plan)} error={error} onCreate={create} onCancel={() => { setError(''); setView('plan'); }} />}
    </div>
  );
}

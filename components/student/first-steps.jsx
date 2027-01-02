'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { Card } from '@/components/ui/PrepCard';
import { ProgressBar } from '@/components/ui/ProgressBar';

const steps = [
  ['role', 'Choose your target role', 'It sets the questions you start with.', '/dashboard/profile'],
  ['interview', 'Finish a practice interview', 'Three questions are enough for a first score.', '/dashboard/interview'],
  ['secondTry', 'Improve one answer', 'Press Try again under your feedback, then compare both answers.', '/dashboard/interview'],
  ['resume', 'Check your resume', 'Upload a PDF to see what to change.', '/dashboard/resume'],
];

/** What a new student can do first. `done` says which steps are finished. Hiding it is remembered in this browser. */
export function FirstSteps({ owner, done }) {
  const key = 'prepedge:first-steps-hidden:' + owner;
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem(key) === 'yes'; } catch { return false; } });
  const finished = steps.filter(([name]) => done[name]).length;
  const next = steps.find(([name]) => !done[name]);
  if (hidden || !next) return null;

  function hide() {
    setHidden(true);
    try { localStorage.setItem(key, 'yes'); } catch { /* Then it comes back with the next visit. */ }
  }
  return (
    <Card className="first-steps">
      <div className="panel-title">
        <h2>Your first steps</h2>
        <span>{finished} of {steps.length} done <button type="button" aria-label="Hide first steps" onClick={hide}><X size={18} aria-hidden="true" /></button></span>
      </div>
      <ProgressBar label="First steps done" value={finished / steps.length * 100} />
      <ol>
        {steps.map(([name, title, detail, href]) => (
          <li key={name} data-done={done[name] || undefined} aria-current={name === next[0] ? 'step' : undefined}>
            <i aria-hidden="true">{done[name] && <Check size={15} strokeWidth={3} />}</i>
            <div>
              {done[name] ? <b>{title}<span className="sr-only">, done</span></b> : <Link href={href}>{title}</Link>}
              <p>{detail}</p>
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}

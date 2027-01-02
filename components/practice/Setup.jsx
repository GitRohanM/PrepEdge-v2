'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { AnimatedThemeToggler } from '@/components/ui/animated-theme-toggler';
import { PlansLink } from '@/components/ui/plans-link';
import LatticeLoader from '@/components/ui/react-bits/LatticeLoader';
import { PRACTICE_ROLES } from '@/lib/practice/practice-roles';
import { Confirm } from './Confirm';

const CHOICES = [
  ['questionType', 'Questions', [['Technical', 'Technical'], ['Behavioural', 'Behavioral'], ['Mixed', 'Mixed']]],
  ['difficulty', 'Difficulty', [['Easy', 'Easy'], ['Medium', 'Medium'], ['Hard', 'Hard'], ['Mixed', 'Mixed']]],
  ['answerMode', 'Answer by', [['voice', 'Speaking'], ['text', 'Typing']]],
];

function Choice({ name, label, options, value, onChange }) {
  return (
    <fieldset className="practice-choice">
      <legend>{label}</legend>
      <div>
        {options.map(([option, text]) => (
          <label key={option}><input type="radio" name={name} value={option} checked={value === option} onChange={() => onChange({ [name]: option })} /><span>{text}</span></label>
        ))}
      </div>
    </fieldset>
  );
}

/** `left` says how many free interviews are left, and `none` that there are none. */
export function Setup({ round, left, none, onConfigure, onStart, onResume, onDiscard }) {
  const { config, open, error, limited, phase } = round;
  const [discarding, setDiscarding] = useState(false);
  const busy = phase === 'checking' || phase === 'starting';
  return (
    <div className="room-theme practice-setup">
      <div>
        <header>
          <Link href="/dashboard"><ArrowLeft size={18} aria-hidden="true" /> Dashboard</Link>
          <AnimatedThemeToggler />
        </header>
        <main>
          <h1>Set up your interview</h1>
          {error && <p className="form-error" role="alert">{error}{limited && <> <PlansLink /></>}</p>}
          {busy ? <p role="status" className="practice-wait">{phase === 'checking' ? 'Checking for an unfinished round…' : <LatticeLoader label={`Choosing questions for ${config.role}…`} />}</p> : <>
            {open && (
              <section className="practice-open" aria-labelledby="open-round">
                <h2 id="open-round">You left a round unfinished</h2>
                <p>{open.role}, {open.answeredCount} of {open.totalQuestions} answered.</p>
                <div>
                  <button type="button" className="ink-button" onClick={onResume}>Resume interview</button>
                  <button type="button" className="practice-link" onClick={() => setDiscarding(true)}>Delete it</button>
                </div>
              </section>
            )}
            <form onSubmit={event => { event.preventDefault(); onStart(); }}>
              <label className="practice-role">Role
                <select value={config.role} onChange={event => onConfigure({ role: event.target.value })}>
                  {!PRACTICE_ROLES.includes(config.role) && <option>{config.role}</option>}
                  {PRACTICE_ROLES.map(role => <option key={role}>{role}</option>)}
                </select>
              </label>
              {CHOICES.map(([name, label, options]) => <Choice key={name} name={name} label={label} options={options} value={config[name]} onChange={onConfigure} />)}
              <label className="practice-count">
                <span>Number of questions <b>{config.count}</b></span>
                <input type="range" min={3} max={10} value={config.count} onChange={event => onConfigure({ count: Number(event.target.value) })} />
              </label>
              {left && !(none && limited) && <p className={none ? 'form-error' : 'practice-left'}>{left}{none && <> <PlansLink /></>}</p>}
              <button type="submit" disabled={none} className={'ink-button' + (open ? ' outline-button' : '')}>{open ? 'Start a new round' : 'Start interview'}</button>
              <p>About {config.count * 2} minutes. You can leave and come back.</p>
            </form>
          </>}
        </main>
      </div>
      <aside><Image src="/landing/room/seat.webp" width={1920} height={1080} alt="" unoptimized loading="eager" /></aside>
      {discarding && <Confirm title="Delete the unfinished round?" text="Its answers and feedback will be removed. This can’t be undone." action="Delete round" onConfirm={onDiscard} onClose={() => setDiscarding(false)} />}
    </div>
  );
}

'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { AnimatedThemeToggler } from '@/components/ui/animated-theme-toggler';
import { Confirm } from './Confirm';

const ROLES = ['Frontend Engineer', 'Backend Engineer', 'Full Stack Developer', 'Data Scientist', 'ML Engineer', 'DevOps Engineer', 'Android Developer', 'System Design'];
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

export function Setup({ round, onConfigure, onStart, onResume, onDiscard }) {
  const { config, open, error, phase } = round;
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
          {error && <p className="form-error" role="alert">{error}</p>}
          {busy ? <p role="status" className="practice-wait">{phase === 'checking' ? 'Checking for an unfinished round…' : `Choosing questions for ${config.role}…`}</p> : <>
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
                  {!ROLES.includes(config.role) && <option>{config.role}</option>}
                  {ROLES.map(role => <option key={role}>{role}</option>)}
                </select>
              </label>
              {CHOICES.map(([name, label, options]) => <Choice key={name} name={name} label={label} options={options} value={config[name]} onChange={onConfigure} />)}
              <label className="practice-count">
                <span>Number of questions <b>{config.count}</b></span>
                <input type="range" min={3} max={10} value={config.count} onChange={event => onConfigure({ count: Number(event.target.value) })} />
              </label>
              <button type="submit" className={'ink-button' + (open ? ' outline-button' : '')}>{open ? 'Start a new round' : 'Take a seat'}</button>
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

'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { DEMO_LINK } from '@/lib/demo/mode';
import { rounds } from './sampleRounds';

// Keep in step with the "tall room" media query in app/landing.css.
const TALL = '(max-width: 700px), (max-width: 960px) and (orientation: portrait)';

function RoomPicture({ name, className, alt = '', priority }) {
  const path = '/landing/room/' + name;
  return (
    <picture>
      <source media={TALL} srcSet={path + '-tall.webp'} width={780} height={1688} />
      <img className={className} src={path + '.webp'} srcSet={`${path}-1200.webp 1200w, ${path}.webp 1920w`} sizes="100vw"
        width={1920} height={1080} alt={alt} fetchPriority={priority ? 'high' : 'low'} decoding="async" />
    </picture>
  );
}

/**
 * The homepage hero. Visitors first see the whole room. "Take a seat" swaps to the view from the
 * candidate's chair, where three sample questions appear on the wall.
 */
export function InterviewRoom({ user, ctaHref, seated, onSeat, onLeave }) {
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState(null);
  const room = useRef(null);
  const question = useRef(null);
  const seatButton = useRef(null);
  const wasSeated = useRef(false);
  const round = rounds[index];
  const selected = round.answers[choice];
  const best = selected && round.answers.every(answer => answer.score <= selected.score);
  const last = index === rounds.length - 1;

  // The control that was just used disappears, so move keyboard focus to what replaced it.
  useEffect(() => {
    if (seated) {
      room.current?.scrollIntoView?.({ block: 'start' });
      question.current?.focus({ preventScroll: true });
    } else if (wasSeated.current) {
      seatButton.current?.focus({ preventScroll: true });
    }
    wasSeated.current = seated;
  }, [seated, index]);

  function show(next) {
    setIndex(next);
    setChoice(null);
  }

  function leave() {
    show(0);
    onLeave();
  }

  return (
    <section ref={room} className={'room' + (seated ? ' is-seated' : '')} aria-labelledby="room-title">
      <RoomPicture name="wide" className="room-view room-wide" priority
        alt="A blue interview room. Two chairs face each other across a table with a yellow microphone." />
      <RoomPicture name="seat" className="room-view room-seat" />
      {/* The same words are 3D letters in the picture. */}
      <h1 id="room-title" className="sr-only">Rehearse the room</h1>

      {seated ? (
        <div className="room-round">
          <div className="room-question">
            <p>Sample question {index + 1} of {rounds.length}</p>
            <h2 ref={question} tabIndex={-1}>{round.question}</h2>
          </div>
          <div className="room-answers">
            {round.answers.map(({ text }, i) => (
              <button type="button" key={text} className="room-answer" aria-pressed={choice === i} onClick={() => setChoice(i)}>{text}</button>
            ))}
            <div aria-live="polite" aria-atomic="true">
              {selected ? (
                <div className="room-feedback">
                  <b><span className="sr-only">Sample score </span>{selected.score}<span className="sr-only"> out of 100</span></b>
                  <p><strong>{best ? 'Stronger answer.' : 'Room to improve.'}</strong> {selected.tip}</p>
                </div>
              ) : <p>Which answer would you give? Scores here are examples.</p>}
            </div>
            {selected && !last && (
              <button type="button" className="ink-button light-button" onClick={() => show(index + 1)}>Next question <ArrowRight size={18} aria-hidden="true" /></button>
            )}
            {selected && last && (
              <Link className="ink-button light-button" href={ctaHref}>{user ? 'Go to dashboard' : 'Create a free account'} <ArrowRight size={18} aria-hidden="true" /></Link>
            )}
            <button type="button" className="room-leave" onClick={leave}>Leave the chair</button>
          </div>
        </div>
      ) : (
        <div className="room-floor">
          <p>Practice real interview questions out loud, get a score, then answer again.</p>
          <div className="room-start">
            <button ref={seatButton} type="button" className="ink-button light-button" onClick={onSeat}>Take a seat</button>
            {DEMO_LINK && <a className="room-demo" href={DEMO_LINK}>Try the full demo <ArrowRight size={18} aria-hidden="true" /></a>}
          </div>
        </div>
      )}
    </section>
  );
}

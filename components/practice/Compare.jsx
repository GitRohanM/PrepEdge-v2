'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import { DEMO, MAIN_SITE } from '@/lib/demo/mode';
import { AILeft } from './Question';
import { compareAttempts, isEstimate } from './round';

const signed = change => change > 0 ? '+' + change : change < 0 ? '−' + -change : 'Same';
const points = change => Math.abs(change) + (Math.abs(change) === 1 ? ' point' : ' points');

function Attempt({ title, answer, evaluation }) {
  return (
    <section>
      <h2>{title}</h2>
      <blockquote>{answer}</blockquote>
      <p>{evaluation.feedback}</p>
      {evaluation.strengths?.length > 0 && <p><b>What worked:</b> {evaluation.strengths.join('; ')}</p>}
      {evaluation.improvements?.length > 0 && <p><b>Try next:</b> {evaluation.improvements.join('; ')}</p>}
    </section>
  );
}

/** Two answers to the same question. The first one always stays, and it is the one that counts. */
export function Compare({ round, onRetry, onNext, onFinish, onBack }) {
  const { questions, index, config, summary, phase, error, aiLeft } = round;
  const question = questions[index];
  const { retry } = question;
  const sample = question.evaluation.modelUsed === 'groq/example';
  const { fair, change, skills, added } = compareAttempts(question);
  const heading = useRef(null);
  const last = index === questions.length - 1;
  const finishing = phase === 'finishing';
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [retry]);

  const title = !fair ? 'Two answers, side by side.' : change > 0 ? `Up ${points(change)}.` : change < 0 ? `Down ${points(change)}.` : 'The same score.';
  const [label, onward] = summary ? ['Back to your results', onBack] : last ? ['See your results', onFinish] : ['Next question', onNext];
  return (
    <div className="room-theme practice-results practice-compare">
      <header>
        <b>{sample ? 'Sample comparison' : `Question ${index + 1} of ${questions.length}`}</b>
        <span>{config.role}</span>
        {DEMO && sample && summary
          ? <a href={MAIN_SITE}>Leave the room</a>
          : <Link href="/dashboard">{summary ? 'Leave the room' : 'Save and leave'}</Link>}
      </header>
      <main>
        <section className="practice-outcome">
          <div>
            <h1 ref={heading} tabIndex={-1}>{title}</h1>
            <p>{question.text}</p>
            <p className="practice-estimate">{fair
              ? 'Your first answer still counts for this round. This try is for practice.'
              : 'AI scoring was unavailable for at least one answer, so these scores can’t be compared fairly. Press Try again to send your answer for scoring once more.'}</p>
            <AILeft left={aiLeft} />
            <div>
              <button type="button" className="ink-button light-button" disabled={finishing} onClick={onward}>{finishing ? 'Preparing your results…' : label} <ArrowRight size={18} aria-hidden="true" /></button>
              <button type="button" className="ink-button practice-plain" disabled={finishing} onClick={onRetry}>Try again</button>
            </div>
            {error && <p className="form-error" role="alert">{error}</p>}
          </div>
          <ul className="score-blocks" aria-label="Scores out of 100">
            {[['First answer', question.evaluation], ['New answer', retry.evaluation]].map(([name, evaluation]) => (
              <li key={name}>
                <div className="score-block" style={{ '--score': evaluation.score }}><b>{evaluation.score}</b></div>
                <span>{name}{isEstimate(evaluation) && <small>Basic estimate</small>}</span>
              </li>
            ))}
          </ul>
          {fair && (
            <ul className="skill-changes" aria-label="Change in each skill">
              {skills.map(({ key, name, before, after }) => (
                <li key={key}>
                  <span>{name}</span>
                  <b>{signed(after - before)}</b>
                  <i aria-hidden="true"><i style={{ width: after + '%' }} /><u style={{ left: before + '%' }} /></i>
                  <small>{before} before, {after} now</small>
                </li>
              ))}
            </ul>
          )}
        </section>
        <div className="wrap practice-attempts">
          <Attempt title="First answer" answer={question.answer} evaluation={question.evaluation} />
          <Attempt title="New answer" answer={retry.answer} evaluation={retry.evaluation} />
          {fair && added.length > 0 && <p className="practice-added"><b>New points you covered:</b> {added.join(', ')}</p>}
        </div>
      </main>
    </div>
  );
}

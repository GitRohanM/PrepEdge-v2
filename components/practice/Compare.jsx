'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import { VoiceNotes } from '@/components/ui/VoiceNote';
import { ScoreBlocks, SkillChanges } from '@/components/student/score-blocks';
import { DEMO, MAIN_SITE } from '@/lib/demo/mode';
import { AILeft } from './Question';
import { markNewPoints } from '@/lib/practice/new-points';
import { compareAttempts } from './round';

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
  const sentences = markNewPoints(retry.answer, question.answer, fair ? added : []);
  const marked = sentences.some(({ isNew }) => isNew);
  const heading = useRef(null);
  const last = index === questions.length - 1;
  const spoken = [['First answer', question.recordings], ['New answer', retry.recordings]].filter(([, recordings]) => recordings?.length);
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
          <ScoreBlocks first={question.evaluation} second={retry.evaluation} />
          {fair && <SkillChanges skills={skills} />}
        </section>
        <div className="wrap practice-attempts">
          {spoken.length > 0 && (
            <section className="practice-heard">
              <h2>{spoken.length > 1 ? 'Hear both answers' : 'Hear your answer'}</h2>
              <div>{spoken.map(([name, recordings]) => <div key={name}><h3>{name}</h3><VoiceNotes recordings={recordings} label={name} /></div>)}</div>
              <small>Only on this page, until you leave or refresh it.</small>
            </section>
          )}
          <Attempt title="First answer" answer={question.answer} evaluation={question.evaluation} />
          <Attempt title="New answer" answer={sentences.map(({ text, isNew }, i) => isNew ? <span key={i}><mark>{text.trimEnd()}</mark> </span> : text)} evaluation={retry.evaluation} />
          {fair && added.length > 0 && <p className="practice-added"><b>New points you covered:</b> {added.join(', ')}{marked && <small>The sentences that come closest to them are marked in your new answer.</small>}</p>}
        </div>
      </main>
    </div>
  );
}

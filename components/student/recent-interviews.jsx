'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import * as Dialog from '@radix-ui/react-dialog';
import { ArrowRight, History, RotateCcw, X } from 'lucide-react';
import { Card } from '@/components/ui/PrepCard';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorCard } from '@/components/ui/error-card';
import LatticeLoader from '@/components/ui/react-bits/LatticeLoader';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import { isEstimate, isUnscored, wasAnswered } from '@/lib/practice/practice-answers';
import { PRACTICE_ZONE } from '@/lib/practice/student-progress';
import { usePracticeRound } from './interview-request';
import { fetchWithSession } from '@/lib/fetch-with-session';

const dateLabel = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: PRACTICE_ZONE });

/** Sends a saved answer to the AI again. */
function ScoreNow({ id, index, scoring, setScoring, onScored }) {
  const [state, setState] = useState(''); // '', 'busy' or why it failed
  async function score() {
    if (scoring) return;
    setScoring(true);
    setState('busy');
    try {
      const response = await fetchWithSession('/api/interviews/answer', {
        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: id, questionIndex: index, scoreSaved: true }),
      });
      const data = await response.json();
      if (!data.success) throw new Error(data.message);
      onScored(data);
    } catch (error) {
      setState((error.message || 'Something went wrong.') + ' Your answer is still saved.');
    } finally {
      setScoring(false);
    }
  }
  return <>
    <button type="button" className="retake" disabled={scoring} onClick={score}>{state === 'busy' ? <LatticeLoader label="Reading your answer…" /> : 'Score it now'}</button>
    {state && state !== 'busy' && <p className="form-error" role="alert">{state}</p>}
  </>;
}

/** `onScored` gets what changed in the round when an answer is scored here: { summary, unscored }. */
export function AnswerFeedback({ id, onScored }) {
  // Each response replaces the round summary. Let it settle before scoring another answer.
  const [scoring, setScoring] = useState(false);
  const [answers, setAnswers] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetchWithSession('/api/report?sessionId=' + encodeURIComponent(id), { signal: controller.signal })
      .then(response => response.json())
      .then(data => {
        if (controller.signal.aborted) return;
        if (data.success && data.session) setAnswers(data.session.answers || []);
        else setFailed(true);
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [id, attempt]);

  if (failed) return <ErrorCard compact message="We couldn’t load this feedback."
    onRetry={() => { setFailed(false); setAttempt(n => n + 1); }} />;
  if (!answers) return <SkeletonCard label="Loading feedback" />;
  const feedback = answers.map((answer, index) => ({ ...answer, index })).filter(a => a.evaluation && wasAnswered(a));
  if (!feedback.length) return <EmptyState compact title="No feedback available" description="This interview has no evaluated answers." />;
  return (
    <ol className="answer-feedback">
      {feedback.map(({ _id, index, questionText, userAnswer, evaluation, retry }, i) => (
        <li key={_id || i}>
          <div className="panel-title">
            <h3>{questionText}</h3>
            {!isUnscored(evaluation) && Number.isFinite(evaluation.score) && <strong>{evaluation.score}%</strong>}
          </div>
          <details><summary>Your answer</summary><p>{userAnswer}</p></details>
          {isEstimate(evaluation) && <p>This score is a basic estimate. AI scoring was unavailable.</p>}
          {isUnscored(evaluation) ? <>
            <p>Not scored yet, because the AI wasn’t available.</p>
            <ScoreNow id={id} index={index} scoring={scoring} setScoring={setScoring} onScored={data => {
              setAnswers(now => now.map((answer, at) => at === index ? { ...answer, evaluation: data.evaluation } : answer));
              onScored?.({ summary: data.summary, unscored: feedback.some(other => other.index !== index && isUnscored(other.evaluation)) });
            }} />
          </> : <p>{evaluation.feedback || 'No written feedback for this answer.'}</p>}
          {evaluation.strengths?.length > 0 && <p><b>What worked</b> {evaluation.strengths.join('; ')}</p>}
          {evaluation.improvements?.length > 0 && <p><b>Try next</b> {evaluation.improvements.join('; ')}</p>}
          {retry?.evaluation && <details><summary>Your second try, {retry.evaluation.score}%{isEstimate(retry.evaluation) && ' (basic estimate)'}</summary><p>{retry.userAnswer}</p><p>{retry.evaluation.feedback}</p></details>}
        </li>
      ))}
    </ol>
  );
}

function FeedbackButton({ session, description, onScored }) {
  return (
    <Dialog.Root>
      <Dialog.Trigger className="feedback-link" aria-label={'View feedback for ' + session.role + ' ' + description}>
        View feedback
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="feedback-overlay" />
        <Dialog.Content className="feedback-dialog">
          <header>
            <div>
              <Dialog.Title>Interview feedback</Dialog.Title>
              <Dialog.Description>{[session.role, description].filter(Boolean).join(' · ')}</Dialog.Description>
            </div>
            <Dialog.Close className="icon-action" aria-label="Close feedback"><X size={20} /></Dialog.Close>
          </header>
          <AnswerFeedback id={session._id} onScored={onScored} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function RecentInterviews({ sessions, onScored }) {
  const start = usePracticeRound();
  return (
    <Card className="recent-interviews">
      <div className="panel-title">
        <h2>Recent interviews</h2>
        <Link href="/dashboard/history">History <ArrowRight size={15} /></Link>
      </div>
      {!sessions.length && <EmptyState compact icon={History} title="No interviews yet" description="Your completed interviews and scores will appear here." />}
      {sessions.slice(0, 3).map(item => {
        const date = item.completedAt && new Date(item.completedAt);
        const description = [date && Number.isFinite(date.getTime()) && dateLabel.format(date), item.difficulty, item.estimated && 'includes basic estimates', item.unscored && 'includes answers without a score'].filter(Boolean).join(' · ');
        return (
          <article className="recent-session" key={item._id}>
            <div><h3>{item.role}</h3><small>{description}</small></div>
            <strong>{item.avgScore == null ? 'Unscored' : item.avgScore + '%'}</strong>
            <div className="session-buttons">
              <FeedbackButton session={item} description={description} onScored={onScored} />
              <button type="button" className="retake" onClick={() => start(item)} aria-label={'Retake ' + item.role + ' ' + description}>
                <RotateCcw size={14} aria-hidden="true" /> Retake
              </button>
            </div>
          </article>
        );
      })}
    </Card>
  );
}

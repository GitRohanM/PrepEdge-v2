'use client';

import { useContext, useEffect, useEffectEvent, useReducer, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useWorkspaceUser } from '@/components/layout/DashboardShell';
import { InterviewRequest } from '@/components/student/interview-request';
import { Setup } from '@/components/practice/Setup';
import { Question } from '@/components/practice/Question';
import { Compare } from '@/components/practice/Compare';
import { Results } from '@/components/practice/Results';
import { MIN_ANSWER, SKIPPED, TOO_SHORT } from '@/lib/practice/practice-answers';
import { practiceRole } from '@/lib/practice/practice-roles';
import { clearDrafts, draftedRetry, initialRound, retryDraft, roundReducer, saveDraft } from '@/components/practice/round';
import { leftText, limitReached } from '@/lib/payments/plan-limit';
import { fetchWithSession } from '@/lib/fetch-with-session';
import './practice.css';

const post = (url, body) => fetchWithSession(url, {
  method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});

const load = (url, signal) => fetchWithSession(url, { credentials: 'include', signal }).then(response => response.json()).catch(() => null);

/** The latest finished round, if one of its questions was answered twice. The demo's entrance leads here. */
async function latestComparison(signal) {
  const list = await load('/api/interviews/sessions?status=completed&limit=1', signal);
  const id = list?.sessions?.[0]?._id;
  const session = id && (await load('/api/report?sessionId=' + id, signal))?.session;
  const index = session ? session.answers.findIndex(({ retry }) => retry?.evaluation) : -1;
  return index === -1 ? null : { session, index };
}

// The role in the student's profile is chosen first.
const roundFor = user => ({ ...initialRound, config: { ...initialRound.config, role: practiceRole(user?.role) || initialRound.config.role } });

export default function InterviewPage() {
  const user = useWorkspaceUser();
  const owner = user?._id;
  const [round, dispatch] = useReducer(roundReducer, user, roundFor);
  const request = useContext(InterviewRequest);
  const show = useSearchParams().get('show');
  const [comparing] = useState(show === 'comparison'); // it stays true after the address has been cleaned
  const pending = useRef(null);
  const busy = useRef(false);

  // State updates arrive after a second fast click, so a ref does the blocking.
  async function once(task) {
    if (busy.current) return;
    busy.current = true;
    try {
      await task();
    } finally {
      busy.current = false;
    }
  }

  const start = (settings = round.config, skill = null) => once(async () => {
    dispatch({ type: 'starting' });
    try {
      const response = await post('/api/interviews/start', settings);
      const data = await response.json();
      const limit = limitReached(response, data);
      if (limit) return dispatch({ type: 'start-failed', error: limit, limited: true });
      if (!data.success || !data.questions?.length) throw new Error(data.message);
      // One interview fewer is left now, also on the next setup page.
      const { left } = user?.planSummary || {};
      if (left?.interviews) {
        const planSummary = { ...user.planSummary, left: { ...left, interviews: left.interviews - 1 } };
        window.dispatchEvent(new CustomEvent('prepedge:user-updated', { detail: { ...user, planSummary } }));
      }
      dispatch({ type: 'started', sessionId: data.sessionId, questions: data.questions, skill });
    } catch (error) {
      dispatch({ type: 'start-failed', error: error.message || 'We couldn’t start the interview. Please try again.' });
    }
  });

  const finishCheck = useEffectEvent(result => {
    const open = result?.sessions?.[0];
    const asked = pending.current;
    pending.current = null;
    dispatch({ type: 'checked', open });
    // Keep the resume choice, and never auto-start if the check failed.
    if (asked && result?.success && Array.isArray(result.sessions) && !open) start(asked.settings, asked.skill);
  });

  useEffect(() => {
    if (request?.current) {
      pending.current = request.current;
      request.current = null;
      dispatch({ type: 'configure', config: pending.current.settings });
    }
    const controller = new AbortController();
    const { signal } = controller;
    (async () => {
      const found = comparing && await latestComparison(signal);
      const result = found ? null : await load('/api/interviews/sessions?status=in_progress', signal);
      if (signal.aborted) return;
      // A retry started from Results belongs to a completed round, absent from the resume list.
      const draft = !found && !pending.current && result?.success && result.sessions?.length === 0 && draftedRetry(owner);
      if (draft) {
        const { sessionId, index } = draft;
        const report = await load('/api/report?sessionId=' + encodeURIComponent(sessionId), signal);
        if (signal.aborted) return;
        const session = report?.session;
        if (session?._id === sessionId && session.status === 'completed' && session.summary && session.answers?.[index]?.evaluation) {
          dispatch({ type: 'opened', session, index });
          return dispatch({ type: 'retry', index });
        }
      }
      if (!found) return finishCheck(result);
      // Otherwise a refresh would show the comparison again, even in the middle of a new round.
      window.history.replaceState(null, '', window.location.pathname);
      dispatch({ type: 'opened', ...found });
    })();
    return () => controller.abort();
  }, [request, comparing, owner]);

  const resume = () => {
    const draft = draftedRetry(owner, round.open._id);
    dispatch({ type: 'resume', retry: draft?.index });
  };

  const discard = () => once(async () => {
    try {
      const response = await fetchWithSession('/api/interviews/sessions?sessionId=' + round.open._id, { method: 'DELETE', credentials: 'include' });
      const data = await response.json();
      if (!data.success) throw new Error(data.message);
      clearDrafts(owner, round.open._id);
      dispatch({ type: 'discarded' });
    } catch (error) {
      dispatch({ type: 'error', error: error.message || 'We couldn’t delete that round. Please try again.' });
    }
  });

  const submit = (answer, timeSpent) => once(async () => {
    const { sessionId, index, retrying } = round;
    if (answer !== SKIPPED && answer.trim().length < MIN_ANSWER) return dispatch({ type: 'error', error: TOO_SHORT });
    dispatch({ type: 'submitting' });
    try {
      const response = await post('/api/interviews/answer', { sessionId, questionIndex: index, answer, timeSpent, ...(retrying && { retry: true }) });
      const data = await response.json();
      if (!data.success) throw new Error(data.message);
      saveDraft(owner, sessionId, retrying ? retryDraft(index) : index, '');
      // Another tab may have answered this question first.
      const kept = data.answer ?? answer.trim();
      dispatch({
        type: 'evaluated', index, answer: kept, evaluation: data.evaluation, aiLeft: data.aiLeft, own: kept === answer.trim(),
        notice: kept === answer.trim() ? data.problem : 'You had already answered this question, so your first answer is kept.',
      });
    } catch (error) {
      dispatch({ type: 'submit-failed', error: (error.message || 'Something went wrong.') + ' Your answer is still here.' });
    }
  });

  const score = index => once(async () => {
    dispatch({ type: 'scoring', index });
    try {
      const response = await post('/api/interviews/answer', { sessionId: round.sessionId, questionIndex: index, scoreSaved: true });
      const data = await response.json();
      if (!data.success) throw new Error(data.message);
      dispatch({ type: 'scored', index, evaluation: data.evaluation, summary: data.summary, aiLeft: data.aiLeft });
    } catch (error) {
      dispatch({ type: 'scoring-failed', error: (error.message || 'Something went wrong.') + ' Your answer is still saved.' });
    }
  });

  const finish = () => once(async () => {
    dispatch({ type: 'finishing' });
    try {
      const response = await post('/api/interviews/complete', { sessionId: round.sessionId });
      const data = await response.json();
      if (!data.success || !data.summary) throw new Error(data.message);
      clearDrafts(owner, round.sessionId);
      dispatch({ type: 'finished', summary: data.summary });
    } catch (error) {
      dispatch({ type: 'finish-failed', error: (error.message || 'We couldn’t load your results.') + ' Your answers are saved.' });
    }
  });

  const retry = index => dispatch({ type: 'retry', index });
  const next = () => dispatch({ type: 'next' });
  const review = () => {
    if (round.retrying) saveDraft(owner, round.sessionId, retryDraft(round.index), '');
    dispatch({ type: 'review' });
  };

  if (round.phase === 'results') return (
    <Results round={round} onAgain={() => dispatch({ type: 'reset' })} onRetry={retry} onCompare={index => dispatch({ type: 'compare', index })} onScore={score} />
  );
  if (round.phase === 'compare' || (round.phase === 'finishing' && round.questions[round.index].retry)) return (
    <Compare round={round} onRetry={() => retry()} onNext={next} onFinish={finish} onBack={review} />
  );
  if (round.questions.length) return (
    <Question owner={owner} key={[owner, round.sessionId, round.index, round.retrying].join(':')} round={round} onSubmit={submit} onFinish={finish} onRecording={recording => dispatch({ type: 'spoke', recording })}
      onMode={answerMode => dispatch({ type: 'configure', config: { answerMode } })} onNext={next} onRetry={() => retry()} onKeep={review} onScore={score} />
  );
  return (
    <Setup round={round} left={leftText(user, 'interviews', 'mock_interviews')} none={user?.planSummary?.left?.interviews === 0} onConfigure={config => dispatch({ type: 'configure', config })} onStart={() => start()}
      onResume={resume} onDiscard={discard} />
  );
}

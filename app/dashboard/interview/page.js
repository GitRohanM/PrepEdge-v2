'use client';

import { useContext, useEffect, useEffectEvent, useReducer, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { InterviewRequest } from '@/components/student/interview-request';
import { Setup } from '@/components/practice/Setup';
import { Question } from '@/components/practice/Question';
import { Results } from '@/components/practice/Results';
import { initialRound, roundReducer, saveDraft } from '@/components/practice/round';
import { handleUpgradeRequired } from '@/lib/handle-upgrade-required';
import { fetchWithSession } from '@/lib/fetch-with-session';
import './practice.css';

const post = (url, body) => fetchWithSession(url, {
  method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});

export default function InterviewPage() {
  const router = useRouter();
  const [round, dispatch] = useReducer(roundReducer, initialRound);
  const request = useContext(InterviewRequest);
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
      if (handleUpgradeRequired(response, data, router)) return dispatch({ type: 'start-failed' });
      if (!data.success || !data.questions?.length) throw new Error(data.message);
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
    fetchWithSession('/api/interviews/sessions?status=in_progress', { credentials: 'include', signal: controller.signal })
      .then(response => response.json())
      .catch(() => null)
      .then(result => { if (!controller.signal.aborted) finishCheck(result); });
    return () => controller.abort();
  }, [request]);

  const discard = () => once(async () => {
    try {
      const response = await fetchWithSession('/api/interviews/sessions?sessionId=' + round.open._id, { method: 'DELETE', credentials: 'include' });
      const data = await response.json();
      if (!data.success) throw new Error(data.message);
      saveDraft();
      dispatch({ type: 'discarded' });
    } catch (error) {
      dispatch({ type: 'error', error: error.message || 'We couldn’t delete that round. Please try again.' });
    }
  });

  const submit = (answer, timeSpent) => once(async () => {
    const { sessionId, index } = round;
    dispatch({ type: 'submitting' });
    try {
      const response = await post('/api/interviews/answer', { sessionId, questionIndex: index, answer, timeSpent });
      const data = await response.json();
      if (!data.success) throw new Error(data.message);
      saveDraft();
      dispatch({ type: 'evaluated', index, answer: answer.trim(), evaluation: data.evaluation });
    } catch (error) {
      dispatch({ type: 'submit-failed', error: (error.message || 'Something went wrong.') + ' Your answer is still here.' });
    }
  });

  const finish = () => once(async () => {
    dispatch({ type: 'finishing' });
    try {
      const response = await post('/api/interviews/complete', { sessionId: round.sessionId });
      const data = await response.json();
      if (!data.success || !data.summary) throw new Error(data.message);
      saveDraft();
      dispatch({ type: 'finished', summary: data.summary });
    } catch (error) {
      dispatch({ type: 'finish-failed', error: (error.message || 'We couldn’t load your results.') + ' Your answers are saved.' });
    }
  });

  if (round.phase === 'results') return <Results round={round} onAgain={() => dispatch({ type: 'reset' })} />;
  if (round.questions.length) return (
    <Question key={round.sessionId + round.index} round={round} onSubmit={submit} onFinish={finish}
      onMode={answerMode => dispatch({ type: 'configure', config: { answerMode } })} onNext={() => dispatch({ type: 'next' })} />
  );
  return (
    <Setup round={round} onConfigure={config => dispatch({ type: 'configure', config })} onStart={() => start()}
      onResume={() => dispatch({ type: 'resume' })} onDiscard={discard} />
  );
}

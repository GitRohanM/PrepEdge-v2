'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Mic, Square } from 'lucide-react';
import { Confirm } from './Confirm';
import { VoiceMeter } from './VoiceMeter';
import { canShowLiveWords } from './live-words';
import { useRecorder } from './use-recorder';
import LatticeLoader from '@/components/ui/react-bits/LatticeLoader';
import { DEMO } from '@/lib/demo/mode';
import { SKIPPED } from '@/lib/practice/practice-answers';
import { VoiceNotes } from '@/components/ui/VoiceNote';
import SignalOrb from '@/components/ui/react-bits/SignalOrb';
import { topicName } from '@/lib/wording';
import { MAX_ANSWER, SUGGESTED_SECONDS, isEstimate, isUnscored, liveWordsWanted, readDraft, retryDraft, saveDraft, saveLiveWordsWanted, wasSkipped } from './round';

const clock = seconds => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');

function Feedback({ question }) {
  const { evaluation } = question;
  if (wasSkipped(question)) return <p>You skipped this one. {evaluation.modelAnswerHint}</p>;
  if (isUnscored(evaluation)) return <p>Your answer is saved. It counts once the AI has scored it, and you can also do that later from History.</p>;
  return <>
    <p className="practice-score"><b>{evaluation.score}</b> <span>out of 100<small>{isEstimate(evaluation) ? 'Basic estimate. AI scoring was unavailable.' : 'Scored by AI'}</small></span></p>
    <p>{evaluation.feedback}</p>
    {evaluation.strengths?.length > 0 && <><h3>What worked</h3><ul>{evaluation.strengths.map(item => <li key={item}>{item}</li>)}</ul></>}
    {evaluation.improvements?.length > 0 && <><h3>Try next</h3><ul>{evaluation.improvements.map(item => <li key={item}>{item}</li>)}</ul></>}
  </>;
}

/** Says how many AI requests are left before they run out. */
export function AILeft({ left }) {
  if (left === null || left > 3) return null;
  return <p className="practice-left">{left === 0 ? 'That was your last AI score for today. ' + (DEMO ? 'History has more example feedback.' : 'New answers are saved, and you can have them scored tomorrow.')
    : `The AI can score ${left} more ${left === 1 ? 'answer' : 'answers'} for you today.`}</p>;
}

/** One question, from the candidate's chair. Mount it with a new key for each question. */
export function Question({ owner, round, onMode, onSubmit, onNext, onFinish, onRetry, onKeep, onScore, onRecording }) {
  const router = useRouter();
  const { phase, sessionId, questions, index, config, skill, error, retrying, scoring, aiLeft } = round;
  const question = questions[index];
  const draft = retrying ? retryDraft(index) : index;
  const previous = retrying && (question.retry || question);
  const advice = previous && previous.evaluation.improvements;
  const [text, setText] = useState(() => readDraft(owner, sessionId, draft)
    // When the AI was unavailable, the same answer can be sent again without retyping it.
    || (previous && isEstimate(previous.evaluation) ? previous.answer : ''));
  const [hint, setHint] = useState(false);
  const [ending, setEnding] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [unsaved, setUnsaved] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [canShowWords] = useState(canShowLiveWords);
  const [showWords, setShowWords] = useState(liveWordsWanted);
  const heading = useRef(null);
  const words = useRef(null);
  const feedback = useRef(null);
  const voice = config.answerMode === 'voice';
  const answering = phase === 'question';
  const scored = Boolean(question.evaluation) && !retrying;
  const unscored = scored && isUnscored(question.evaluation);
  const waiting = phase === 'finishing' || scoring !== null;
  const last = index === questions.length - 1;

  function write(value) {
    setText(value);
    const saved = saveDraft(owner, sessionId, draft, value);
    setUnsaved(!saved);
    return saved;
  }

  const recorder = useRecorder({ live: canShowWords && showWords, soon: voice && answering, onRecording, onText: spoken => write(text ? text.trimEnd() + ' ' + spoken : spoken) });
  const listening = recorder.status === 'recording';
  const recording = recorder.status !== 'idle';
  const pendingSpeech = listening || recorder.status === 'transcribing';
  const busy = leaving || recording || !!recorder.retry;
  const atRisk = !scored && (pendingSpeech || !!recorder.retry || unsaved);

  async function leave() {
    if (leaving || recorder.retry) return;
    setLeaving(true);
    // During recording the final draft is written by onText, after the last audio chunk arrives.
    const saved = pendingSpeech ? await recorder.finishRecording() : write(text);
    if (saved) router.push('/dashboard');
    else setLeaving(false);
  }

  useEffect(() => {
    if (!atRisk) return;
    function warn(event) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [atRisk]);

  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => { if (scored) feedback.current?.focus({ preventScroll: true }); }, [scored]);
  // Keep the newest words in view.
  useEffect(() => { if (words.current) words.current.scrollTop = words.current.scrollHeight; }, [recorder.words]);
  useEffect(() => {
    if (!answering) return;
    const timer = setInterval(() => setElapsed(now => now + 1), 1000);
    return () => clearInterval(timer);
  }, [answering]);

  const interviewer = listening ? 'listening' : phase === 'submitting' || scoring !== null || recorder.status === 'transcribing' ? 'thinking' : 'idle';
  const left = SUGGESTED_SECONDS - elapsed;
  const status = {
    idle: text ? 'Record more' : 'Record your answer in English', asking: 'Waiting for your microphone…',
    recording: 'Recording ' + clock(recorder.seconds), transcribing: <LatticeLoader label="Turning your voice into text…" />,
  }[recorder.status];

  return (
    <div className="room-theme practice-room">
      <picture>
        <source media="(max-width: 700px), (max-width: 960px) and (orientation: portrait)" srcSet="/landing/room/seat-tall.webp" width={780} height={1688} />
        <img src="/landing/room/seat.webp" width={1920} height={1080} alt="" />
      </picture>
      <header>
        <b>Question {index + 1} of {questions.length}</b>
        <span className="practice-role-name">{config.role}</span>
        {!scored && <span role="timer">{left > 0 ? <>{clock(left)}<span> suggested</span></> : 'Time’s up'}</span>}
        {scored ? <Link href="/dashboard">Save and leave</Link> :
          <button type="button" disabled={leaving || !answering || recorder.status === 'asking' || !!recorder.retry} onClick={leave}>
            {leaving ? 'Saving answer…' : 'Save and leave'}
          </button>}
      </header>
      <main>
        <div className="practice-interviewer"><SignalOrb state={interviewer} level={recorder.level} /></div>
        <div className="practice-question">
          <p>{topicName(question.category)}{question.difficulty && ', ' + question.difficulty.toLowerCase()}</p>
          <h1 ref={heading} tabIndex={-1} className={question.text.length > 110 ? 'is-long' : undefined}>{question.text}</h1>
        </div>

        {voice && !scored && (
          <div className="practice-voice">
            <button type="button" aria-label={listening ? 'Stop recording' : 'Start recording'} disabled={!answering || leaving || !!recorder.retry || recorder.status === 'asking' || recorder.status === 'transcribing'}
              onPointerEnter={recorder.getReady} onFocus={recorder.getReady} onClick={listening ? recorder.stop : recorder.start}>
              {listening ? <Square size={26} fill="currentColor" aria-hidden="true" /> : <Mic size={30} aria-hidden="true" />}
            </button>
            <div><p role={listening ? undefined : 'status'}>{status}</p><VoiceMeter live={listening} level={recorder.level} />
              {recorder.words ? <div className="live-words"><p ref={words}>{recorder.words}</p></div>
                : listening && recorder.wordsProblem ? <p className="live-problem" role="status">{recorder.wordsProblem}</p>
                : canShowWords && !recording && (
                <label className="live-choice"><input type="checkbox" checked={showWords} onChange={event => { setShowWords(event.target.checked); saveLiveWordsWanted(event.target.checked); }} />
                  <span>Show my words while I speak <small>Sends the sound to Deepgram, or your browser’s speech service.</small></span></label>
              )}
            </div>
          </div>
        )}

        <section className="practice-sheet" aria-label={scored ? 'Feedback' : 'Answer sheet'}>
          {scored ? (
            <div className="practice-feedback">
              <h2 ref={feedback} tabIndex={-1}>{wasSkipped(question) ? 'Skipped' : unscored ? 'Not scored yet' : 'Your feedback'}</h2>
              <Feedback question={question} />
              {question.recordings?.length > 0 && <div className="practice-heard"><h3>Hear your answer</h3><VoiceNotes recordings={question.recordings} label="Your answer" /><small>Only on this page, until you leave or refresh it.</small></div>}
              {!wasSkipped(question) && <details><summary>Your answer</summary><p>{question.answer}</p></details>}
              {!wasSkipped(question) && !unscored && <AILeft left={aiLeft} />}
            </div>
          ) : <>
            <div className="practice-sheet-top">
              <label htmlFor="answer">{retrying ? 'Your new answer' : 'Your answer'}</label>
              <button type="button" className="practice-link" disabled={recording || !answering} onClick={() => onMode(voice ? 'text' : 'voice')}>{voice ? 'Just type' : 'Use my voice'}</button>
            </div>
            {advice?.length > 0 && <div className="practice-hint"><b>Advice from last time</b><ul>{advice.slice(0, 2).map(item => <li key={item}>{item}</li>)}</ul></div>}
            <textarea id="answer" value={text} maxLength={MAX_ANSWER} disabled={!answering || leaving} onChange={event => write(event.target.value)}
              placeholder={voice ? 'Your words appear here when you stop. You can edit them.' : 'Type your answer. Include a real example.'} />
            {pendingSpeech && <p role="status">Keep this tab open until your words are saved. Closing it can lose the recording.</p>}
            {text.length > MAX_ANSWER && <p className="form-error" role="alert">Shorten your answer by {text.length - MAX_ANSWER} characters before submitting.</p>}
            {recorder.error && <p className="form-error" role="alert">
              {recorder.error}
              {recorder.retry && <> <button type="button" onClick={recorder.retry}>Try that recording again</button></>}
              {recorder.keepWords && <> <button type="button" onClick={recorder.keepWords}>Use the words on screen</button></>}
              {recorder.retry && <> <button type="button" onClick={recorder.discardRecording}>Discard recording</button></>}
            </p>}
            {unsaved && <p className="form-error" role="alert">
              We couldn’t save this draft in your browser. Copy your answer or try Save and leave again.{' '}
              <button type="button" disabled={recording} onClick={() => setDiscarding(true)}>Leave without saving</button>
            </p>}
            {hint && <p className="practice-hint">{skill?.tip || 'Describe the situation, your task, what you did and the result.'}</p>}
          </>}
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="practice-actions">
            {scored ? <>
              <button type="button" className="ink-button" disabled={waiting} onClick={last ? onFinish : onNext}>
                {phase === 'finishing' ? 'Preparing your results…' : last ? 'See your results' : 'Next question'} <ArrowRight size={18} aria-hidden="true" />
              </button>
              {unscored ? <button type="button" className="ink-button outline-button" disabled={waiting} onClick={() => onScore(index)}>{scoring === index ? <LatticeLoader label="Reading your answer…" /> : 'Score it now'}</button>
                : !wasSkipped(question) && <button type="button" className="ink-button outline-button" disabled={waiting} onClick={onRetry}>Try again</button>}
            </> : <>
              <button type="button" className="ink-button" disabled={!answering || busy || !text.trim() || text.length > MAX_ANSWER} onClick={() => onSubmit(text, elapsed)}>{phase === 'submitting' ? <LatticeLoader label="Reading your answer…" /> : 'Submit'}</button>
              {phase !== 'submitting' && <button type="button" className="ink-button outline-button" aria-pressed={hint} onClick={() => setHint(!hint)}>Hint</button>}
            </>}
          </div>
          {retrying ? (
            <div className="practice-more">
              <button type="button" className="practice-link" disabled={!answering || busy} onClick={onKeep}>Go back without a new answer</button>
            </div>
          ) : !(scored && last) && (
            <div className="practice-more">
              {!scored && <button type="button" className="practice-link" disabled={!answering || busy} onClick={() => onSubmit(SKIPPED, elapsed)}>Skip question</button>}
              <button type="button" className="practice-link" disabled={busy || waiting || !(answering || phase === 'feedback')} onClick={() => setEnding(true)}>Finish now</button>
            </div>
          )}
        </section>
      </main>
      {discarding && <Confirm title="Leave without saving?" text="You’ll lose any changes since the last saved draft." action="Leave without saving" onConfirm={() => router.push('/dashboard')} onClose={() => setDiscarding(false)} />}
      {ending && <Confirm title="Finish this round now?" text="You’ll get results for the questions you’ve answered. The rest will stay unanswered." action="Finish round" onConfirm={onFinish} onClose={() => setEnding(false)} />}
    </div>
  );
}

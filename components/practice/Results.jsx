'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { Plus } from 'lucide-react';
import { ScoreBars } from '@/components/student/score-bars';
import { VoiceNotes } from '@/components/ui/VoiceNote';
import LatticeLoader from '@/components/ui/react-bits/LatticeLoader';
import { downloadReport, isEstimate, isUnscored, skillAverages, wasSkipped } from './round';

export function Results({ round, onAgain, onRetry, onCompare, onScore }) {
  const { questions, summary, config, scoring, error } = round;
  const heading = useRef(null);
  const skills = skillAverages(questions);
  const scored = skills.length > 0;
  const unscored = questions.filter(question => isUnscored(question.evaluation)).length;
  const estimated = questions.some(question => isEstimate(question.evaluation));
  const lowest = scored && [...skills].sort((a, b) => a.score - b.score)[0];
  const topics = [...new Set(questions.flatMap(question => question.evaluation?.suggestedTopics || []))];
  const minutes = Math.round((summary.totalTimeSpent || 0) / 60);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);

  return (
    <div className="room-theme practice-results">
      <header><b>{config.role}</b><Link href="/dashboard">Leave the room</Link></header>
      <main>
        <section className="practice-outcome">
          <div>
            <h1 ref={heading} tabIndex={-1}>{scored ? `You scored ${summary.avgScore} out of 100.` : unscored ? 'Your answers are saved.' : 'No answers to score this time.'}</h1>
            <p>{scored
              ? <>You answered {summary.answeredQuestions} of {questions.length} questions{minutes > 0 && <> in {minutes} {minutes === 1 ? 'minute' : 'minutes'}</>}. {summary.grade && <>That’s grade {summary.grade}{summary.passed ? ', a pass' : ', below the pass mark of 60'}.</>}</>
              : unscored ? 'They have no score yet, because the AI wasn’t available. Open a question below to have it scored, now or later from History.'
              : 'Answer at least one question to get a score and feedback.'}</p>
            {scored && unscored > 0 && <p className="practice-estimate">{unscored === 1 ? 'One answer has' : unscored + ' answers have'} no score yet, so {unscored === 1 ? 'it isn’t' : 'they aren’t'} part of this result. Open {unscored === 1 ? 'it' : 'them'} below to have {unscored === 1 ? 'it' : 'them'} scored.</p>}
            {estimated && <p className="practice-estimate">Some scores are basic estimates, because AI scoring was unavailable.</p>}
            <div>
              <button type="button" className="ink-button light-button" onClick={onAgain}>Start another round</button>
              {scored && <button type="button" className="ink-button practice-plain" onClick={() => downloadReport(round)}>Download report</button>}
            </div>
          </div>
          {scored && (
            <ScoreBars scores={skills} label="Average score for each skill" />
          )}
        </section>

        <div className="wrap practice-review">
          <section aria-labelledby="review-title">
            <h2 id="review-title">Question by question</h2>
            {questions.map((question, i) => {
              const { evaluation } = question;
              const answered = evaluation && !wasSkipped(question);
              const waiting = answered && isUnscored(evaluation);
              return (
                <details key={i}>
                  <summary><span>{question.text}</span><b>{waiting ? 'Not scored yet' : answered ? evaluation.score : evaluation ? 'Skipped' : 'Not answered'}</b><Plus size={20} aria-hidden="true" /></summary>
                  <div>
                    {answered && <VoiceNotes recordings={question.recordings} label="Your answer" />}
                    {answered && <blockquote>{question.answer}</blockquote>}
                    {answered && <p>{evaluation.feedback}</p>}
                    {answered && evaluation.strengths?.length > 0 && <p><b>What worked:</b> {evaluation.strengths.join('; ')}</p>}
                    {answered && evaluation.improvements?.length > 0 && <p><b>Try next:</b> {evaluation.improvements.join('; ')}</p>}
                    {evaluation?.modelAnswerHint && <p><b>A strong answer:</b> {evaluation.modelAnswerHint}</p>}
                    {answered && isEstimate(evaluation) && <p>This score is a basic estimate.</p>}
                    {waiting && error && <p className="form-error" role="alert">{error}</p>}
                    {waiting && <p className="practice-again"><button type="button" className="practice-link" disabled={scoring !== null} onClick={() => onScore(i)}>{scoring === i ? <LatticeLoader label="Reading your answer…" /> : 'Score it now'}</button></p>}
                    {answered && !waiting && <p className="practice-again">
                      {question.retry && <button type="button" className="practice-link" onClick={() => onCompare(i)}>Compare your two answers</button>}
                      <button type="button" className="practice-link" onClick={() => onRetry(i)}>Try this question again</button>
                    </p>}
                    {!evaluation && <p>You finished the round before this question.</p>}
                  </div>
                </details>
              );
            })}
          </section>
          {lowest && (
            <aside>
              <h2>Work on {lowest.name.toLowerCase()} next</h2>
              <p>It’s your lowest skill in this round, at {lowest.score}.</p>
              {topics.length > 0 && <><h3>Topics to study</h3><ul>{topics.map(topic => <li key={topic}>{topic}</li>)}</ul></>}
            </aside>
          )}
        </div>
      </main>
    </div>
  );
}

'use client';

import { useState } from 'react';
import { ArrowRight, RotateCcw, Sparkles, Check, Lightbulb, Mic } from 'lucide-react';

const rounds = [
  {
    topic: 'Behavioral',
    question: 'Tell me about a time you disagreed with a teammate.',
    answers: [
      ['We argued about the launch date, but we worked it out and shipped on time.', 'The outcome is clear. Explain how you resolved the disagreement so the interviewer can see your role in it.'],
      ['A teammate wanted to delay our launch for testing. I proposed a pilot with ten customers. We caught two bugs and still shipped on time.', 'You showed what was at stake, the action you took and a concrete result. Add how your teammate responded to your proposal.'],
    ], best: 1,
  },
  {
    topic: 'Technical',
    question: 'How would you speed up a slow database query?',
    answers: [
      ['I’d inspect the query plan for full table scans, test an index on the filtered columns, then compare latency and write costs.', 'You gave a diagnostic step and a way to verify the fix. To go further, explain what you would try if the index didn’t help.'],
      ['I’d add indexes to every column so searches run faster.', 'Indexes can slow writes and use extra space. Start by looking at the query plan and narrow the change to the columns in use.'],
    ], best: 0,
  },
  {
    topic: 'System design',
    question: 'How would you prevent a popular link from overloading a URL shortener?',
    answers: [
      ['I’d run more copies of the app behind a load balancer.', 'Extra servers help with traffic, but repeated lookups can still overload the database. Explain how you would cache popular links.'],
      ['I’d cache redirects at the edge, set a short expiry for editable links and monitor cache misses and database load.', 'You addressed the hot link and the risk of stale data. You could also discuss what happens when a cache entry expires during a traffic spike.'],
    ], best: 1,
  },
];

export function InteractiveDemo() {
  const [topic, setTopic] = useState(0);
  const [choice, setChoice] = useState(null);
  const round = rounds[topic];
  function changeTopic(next) {
    setTopic(next);
    setChoice(null);
  }
  const best = choice === round.best;
  return (
    <section id="how-it-works" className="demo-section">
      <div className="wrap demo-layout section-block" id="demo">
        <div>
          <span className="kicker">How it works</span>
          <h2>Take a <em>practice round.</em></h2>
          <ol className="demo-steps">
            <li><b>Pick an interview.</b><p>Choose a topic to see a sample question.</p></li>
            <li><b>Try an answer.</b><p>Select a sample response. In a full interview you can speak or type your own.</p></li>
            <li><b>Review the feedback.</b><p>Compare both answers and see what makes one stronger.</p></li>
          </ol>
        </div>
        <div className="sample-round">
          <div className="topic-row" role="group" aria-label="Interview topic">
            {rounds.map(({ topic: title }, i) =>
              <button key={title} onClick={() => changeTopic(i)} aria-pressed={i === topic}>{title}</button>
            )}
          </div>
          <div className="sample-content">
            <div className="sample-label"><Mic size={16} /> Sample question</div>
            <h3>{round.question}</h3>
            {round.answers.map(([answer], i) => (
              <button key={answer} className="choice" aria-pressed={choice === i} onClick={() => setChoice(i)}>
                <span>{i === 0 ? 'A' : 'B'}</span>{answer}
              </button>
            ))}
            <div aria-live="polite">
              {choice !== null && (
                <div className="sample-feedback">
                  <strong>{best ? <Check size={17} /> : <Lightbulb size={17} />}{best ? 'Stronger answer' : 'Room to improve'}</strong>
                  <p>{round.answers[choice][1]}</p>
                  <button onClick={() => changeTopic((topic + 1) % rounds.length)}>
                    {topic === rounds.length - 1 ? <>Start over <RotateCcw size={15} /></> : <>Next question <ArrowRight size={16} /></>}
                  </button>
                </div>
              )}
              {choice === null && <span className="sample-hint"><Sparkles size={16} /> Pick an answer to see sample feedback</span>}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, RotateCcw, Sparkles, Check, Lightbulb, Mic } from 'lucide-react';

const rounds = [
  {
    topic: 'Behavioral',
    question: 'Tell me about a time you disagreed with a teammate.',
    answers: [
      {
        text: 'We argued about the launch date, but we worked it out and shipped on time.',
        score: 48, tip: 'Describe the specific step you took to resolve the disagreement.',
      },
      {
        text: 'A teammate wanted to delay our launch for testing. I proposed a pilot with ten customers. We caught two bugs and still shipped on time.',
        score: 92, tip: 'Add how your teammate responded to the pilot proposal.',
      },
    ],
  },
  {
    topic: 'Technical',
    question: 'How would you speed up a slow database query?',
    answers: [
      {
        text: 'I’d inspect the query plan for full table scans, test an index on the filtered columns, then compare latency and write costs.',
        score: 89, tip: 'Explain what you would try if the index didn’t reduce latency.',
      },
      {
        text: 'I’d add indexes to every column so searches run faster.',
        score: 36, tip: 'Start with the query plan to identify which columns need an index.',
      },
    ],
  },
  {
    topic: 'System design',
    question: 'How would you prevent a popular link from overloading a URL shortener?',
    answers: [
      {
        text: 'I’d run more copies of the app behind a load balancer.',
        score: 52, tip: 'Explain how caching popular links would reduce repeated database lookups.',
      },
      {
        text: 'I’d cache redirects at the edge, set a short expiry for editable links and monitor cache misses and database load.',
        score: 91, tip: 'Describe how to avoid a flood of requests when a popular cache entry expires.',
      },
    ],
  },
];

export function InteractiveDemo() {
  const [topic, setTopic] = useState(0);
  const [choice, setChoice] = useState(null);
  const heading = useRef(null);
  const advance = useRef(false);
  const nextButton = useRef(null);
  const round = rounds[topic];
  const selected = round.answers[choice];
  const best = selected && round.answers.every(answer => answer.score <= selected.score);

  useEffect(() => {
    if (advance.current) {
      advance.current = false;
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView?.({ block: 'nearest' });
    } else if (choice !== null) {
      nextButton.current?.scrollIntoView?.({ block: 'nearest' });
    }
  }, [topic, choice]);

  function changeTopic(next) {
    setTopic(next);
    setChoice(null);
  }

  return (
    <section id="how-it-works" className="demo-section" aria-labelledby="demo-title">
      <div className="wrap demo-layout section-block" id="demo">
        <div>
          <span className="kicker">How it works</span>
          <h2 id="demo-title">Take a <em>practice round.</em></h2>
          <p>Pick a topic, then choose an answer. Compare the sample scores and tips to see what makes one response stronger.</p>
          <div className="topic-row" role="group" aria-label="Interview topic">
            {rounds.map(({ topic: title }, i) =>
              <button type="button" key={title} onClick={() => changeTopic(i)} aria-pressed={i === topic}>{title}</button>
            )}
          </div>
        </div>
        <div className="sample-round">
          <div className="sample-label"><Mic size={16} aria-hidden="true" /> Sample question <span>{topic + 1} / {rounds.length}</span></div>
          <h3 ref={heading} tabIndex={-1}>{round.question}</h3>
          {round.answers.map(({ text }, i) => (
            <button type="button" key={text} className="choice" aria-pressed={choice === i} onClick={() => setChoice(i)}>
              <span>{i === 0 ? 'A' : 'B'}</span>{text}
            </button>
          ))}
          <div aria-live="polite" aria-atomic="true">
            {selected ? (
              <div className="sample-feedback" key={choice}>
                <div className="answer-score"><span className="sr-only">Sample score </span><b>{selected.score}</b><span>/100</span></div>
                <div>
                  <strong>{best ? <Check size={17} /> : <Lightbulb size={17} />}{best ? 'Stronger answer' : 'Room to improve'}</strong>
                  <p><b>Tip</b> {selected.tip}</p>
                </div>
              </div>
            ) : <span className="sample-hint"><Sparkles size={16} /> Pick an answer to see its sample score and tip</span>}
          </div>
          {selected && (
            <button ref={nextButton} type="button" className="next-round ink-button small" onClick={() => {
              advance.current = true;
              changeTopic((topic + 1) % rounds.length);
            }}>
              {topic === rounds.length - 1 ? <>Start over <RotateCcw size={15} /></> : <>Next question <ArrowRight size={16} /></>}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

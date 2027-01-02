import { compareAttempts } from '@/components/practice/round';
import { ScoreBlocks, SkillChanges } from '@/components/student/score-blocks';
import { SAMPLE_SCORES } from '@/lib/demo/mode';
import { finishedRound } from '@/lib/demo/rounds';

// The same question, answers and scores as “View a sample comparison” in the demo.
const [sample] = finishedRound({ at: 0, picks: [['slowPage', 'weak', SAMPLE_SCORES[0]]], retry: SAMPLE_SCORES[1] }).answers;
const { change, skills } = compareAttempts(sample);

const tools = [
  ['Resume analysis', 'Check your resume against the role you want and find missing skills or keywords.'],
  ['AI coach', 'Ask for an example or work through a tricky follow-up question.'],
  ['Study plans', 'Get a seven-day plan built around your weakest interview skills.'],
  ['Expert interviews', 'Book a paid, one-on-one session with a real interviewer.'],
];

function Answer({ title, answer, label, points }) {
  return (
    <section>
      <h3>{title}</h3>
      <blockquote>{answer}</blockquote>
      <p><b>{label}</b> {points.join('; ')}</p>
    </section>
  );
}

export function Features() {
  return (
    <section className="wrap home-block" id="features" aria-labelledby="proof-title">
      <div className="proof-head">
        <h2 id="proof-title">Same question, {change} points higher.</h2>
        <p>The first answer names two fixes. The second says how the problem was found and what changed.</p>
      </div>
      <div className="proof-window">
        <div className="proof-room">
          <p className="proof-bar"><b>Sample comparison</b> <span>Frontend Engineer</span></p>
          <div className="proof-score">
            <div>
              <h3>Up {change} points.</h3>
              <p>{sample.questionText}</p>
            </div>
            <ScoreBlocks first={sample.evaluation} second={sample.retry.evaluation} />
          </div>
          <SkillChanges skills={skills} />
        </div>
        <div className="proof-answers">
          <Answer title="First answer" answer={sample.userAnswer} label="Try next:" points={sample.evaluation.improvements} />
          <Answer title="New answer" answer={sample.retry.userAnswer} label="What worked:" points={sample.retry.evaluation.strengths} />
        </div>
      </div>
      <h2 className="tools-title">Everything else you bring into the room.</h2>
      <dl className="tools">
        {tools.map(([name, detail]) => <div key={name}><dt>{name}</dt><dd>{detail}</dd></div>)}
      </dl>
    </section>
  );
}

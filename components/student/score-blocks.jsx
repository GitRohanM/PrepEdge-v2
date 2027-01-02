import { isEstimate } from '@/components/practice/round';

const signed = change => change > 0 ? '+' + change : change < 0 ? '−' + -change : 'Same';

/** The scores of two answers to the same question, as blocks on the blue room background. */
export function ScoreBlocks({ first, second }) {
  return (
    <ul className="score-blocks" aria-label="Scores out of 100">
      {[['First answer', first], ['New answer', second]].map(([name, evaluation]) => (
        <li key={name}>
          <div className="score-block" style={{ '--score': evaluation.score }}><b>{evaluation.score}</b></div>
          <span>{name}{isEstimate(evaluation) && <small>Basic estimate</small>}</span>
        </li>
      ))}
    </ul>
  );
}

/** `skills` comes from compareAttempts. */
export function SkillChanges({ skills }) {
  return (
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
  );
}

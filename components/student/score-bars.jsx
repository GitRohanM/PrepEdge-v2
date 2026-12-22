/** Yellow bars for scores out of 100, made for the blue room background. */
export function ScoreBars({ scores, label }) {
  return (
    <ul className="score-bars" aria-label={label}>
      {scores.map(({ name, score }) => <li key={name}><span>{name}</span><b>{score}</b><i style={{ width: score + '%' }} /></li>)}
    </ul>
  );
}

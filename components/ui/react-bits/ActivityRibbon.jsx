'use client';

import { useState } from 'react';
import './ActivityRibbon.css';

const WIDTH = 1000; // of the drawing, which stretches to the space it gets

/** A smooth line through every score. It never rises above or falls below the scores on both sides. */
function lineThrough(scores) {
  const step = WIDTH / (scores.length - 1);
  const y = scores.map(score => 100 - score);
  const slope = y.map((here, i) => {
    const before = here - y[i - 1], after = y[i + 1] - here;
    if (i === 0) return after;
    if (i === y.length - 1) return before;
    return before * after > 0 ? 2 * before * after / (before + after) : 0;
  });
  return y.map((here, i) => i === 0 ? `M0 ${here}`
    : `C${(i - 2 / 3) * step} ${y[i - 1] + slope[i - 1] / 3} ${(i - 1 / 3) * step} ${here - slope[i] / 3} ${i * step} ${here}`).join('');
}

function change(now, before) {
  const points = now - before;
  if (!points) return 'Same as before';
  return `${points > 0 ? 'Up' : 'Down'} ${Math.abs(points)} ${Math.abs(points) === 1 ? 'point' : 'points'}`;
}

/**
 * Scores from 0 to 100 as a line to slide along. `data` holds at least two { label, role, score }, oldest first.
 * Without a pointer or a key press it shows the newest one.
 * Shortened from ActivityRibbon of React Bits (reactbits.dev), see LICENSE.md.
 */
export default function ActivityRibbon({ data, label, height }) {
  const last = data.length - 1;
  const [chosen, setChosen] = useState(last);
  const { score, role, label: date } = data[chosen];
  const at = index => index / last * 100 + '%';
  const line = lineThrough(data.map(point => point.score));

  const keep = index => setChosen(Math.max(0, Math.min(last, index)));
  function point(event) {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    keep(Math.round((event.clientX - left) / width * last));
  }
  function press(event) {
    const next = { ArrowLeft: chosen - 1, ArrowDown: chosen - 1, ArrowRight: chosen + 1, ArrowUp: chosen + 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    keep(next);
  }

  return (
    <div className="activity-ribbon" style={{ height, '--at': at(chosen), '--score': 100 - score + '%' }}>
      <p aria-hidden="true">
        <b>{score}%</b> <span>{date}, {role}</span>
        {chosen > 0 && <span className="ribbon-change">{change(score, data[chosen - 1].score)}</span>}
      </p>
      <div className="ribbon-scale" aria-hidden="true"><span>100%</span><span>50%</span><span>0%</span></div>
      <div className="ribbon-plot" role="slider" tabIndex={0} aria-label={label} aria-valuemin={1} aria-valuemax={data.length} aria-valuenow={chosen + 1}
        aria-valuetext={`${date}, ${role}, ${score}%`} onKeyDown={press}
        onPointerDown={event => { event.currentTarget.setPointerCapture?.(event.pointerId); point(event); }}
        onPointerMove={event => { if (event.pointerType === 'mouse' || event.buttons) point(event); }}
        onPointerLeave={event => { if (event.pointerType === 'mouse') setChosen(last); }}>
        <svg viewBox={`0 0 ${WIDTH} 100`} preserveAspectRatio="none" aria-hidden="true">
          <path className="ribbon-grid" d={`M0 0H${WIDTH}M0 50H${WIDTH}M0 100H${WIDTH}`} />
          <path className="ribbon-rest" d={line} />
          <g>
            <path className="ribbon-fill" d={line + `V100H0Z`} />
            <path className="ribbon-line" d={line} />
          </g>
        </svg>
        {/* Single interviews are easy to hit only while there are a few. */}
        {data.length <= 12 && data.map((entry, i) => <i key={i} className={i > chosen ? 'is-later' : undefined} style={{ left: at(i), top: 100 - entry.score + '%' }} />)}
        <u />
      </div>
      <div className="ribbon-dates" aria-hidden="true"><span>{data[0].label}</span><span>{data[last].label}</span></div>
    </div>
  );
}

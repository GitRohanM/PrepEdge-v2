'use client';

import Image from 'next/image';
import { useState } from 'react';
import Counter from '@/components/ui/react-bits/Counter';
import RubberSegment from '@/components/ui/react-bits/RubberSegment';

// left/top place each label above its blocks in the pictures, as a percentage of the 16:9 frame.
// The scores also set the block heights in tools/interview-room/room.py, so change both together.
const skills = [
  { name: 'Communication', scores: [60, 80], left: 27.2, top: [49.3, 42.6] },
  { name: 'Technical', scores: [56, 84], left: 42.9, top: [49.3, 40.2] },
  { name: 'Problem solving', scores: [44, 88], left: 57.7, top: [51.9, 38] },
  { name: 'Application', scores: [56, 76], left: 71.6, top: [46.9, 40.8] },
];

export function Progress() {
  const [attempt, setAttempt] = useState(1);
  return (
    <section id="how-it-works" className="room-split" aria-labelledby="progress-title">
      <div className="room-copy">
        <h2 id="progress-title">Find what was missing. Then fix it.</h2>
        <p>Use the feedback to try the same question again. Each stack shows how your score changed for one skill.</p>
        <RubberSegment label="Attempt" value={attempt} onChange={setAttempt} items={[[0, 'First answer'], [1, 'Second answer']]} />
        <small>Example scores for one question. Only the first answer counts toward your average.</small>
        <small>AI feedback has daily limits. If scoring is unavailable, we save your answer so you can request a score later from History.</small>
      </div>
      <div className="blocks">
        <div className="blocks-frame">
          <Image src="/landing/room/results-second.webp" width={1600} height={900} unoptimized
            alt="Four stacks of yellow blocks on the blue table, one for each skill" />
          <Image src="/landing/room/results-first.webp" width={1600} height={900} unoptimized alt="" className={attempt ? 'is-hidden' : undefined} />
          {/* A longer fade would let the rolling digits run over the names below them. */}
          <ul aria-live="polite" data-attempt={attempt}>
            {skills.map(({ name, scores, left, top }) => (
              <li key={name} style={{ left: left + '%', top: top[attempt] + '%' }}><b><Counter value={scores[attempt]} fontSize="inherit" bounce={0} intro={false} fade={0.08} /></b> {name}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

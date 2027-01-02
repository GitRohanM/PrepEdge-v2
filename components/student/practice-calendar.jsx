'use client';

import { useState } from 'react';
import { Card } from '@/components/ui/PrepCard';
import { PRACTICE_ZONE } from '@/lib/practice/student-progress';

const DAY = 86400000;
const names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const format = options => new Intl.DateTimeFormat('en-GB', { ...options, timeZone: PRACTICE_ZONE });
const full = format({ weekday: 'long', day: 'numeric', month: 'long' });
const month = format({ month: 'short' });
const interviews = count => count === 0 ? 'no interviews' : count === 1 ? '1 interview' : count + ' interviews';

/** One square for each day of the last weeks. `weeks` is a list of { start, days }, and this week ends today. */
export function PracticeCalendar({ weeks }) {
  const [chosen, setChosen] = useState(null);
  const days = weeks.flatMap(({ start, days }, week) => days.map((count, i) => ({ date: new Date(+new Date(start) + i * DAY), count, week, weekday: i })));
  const active = days.filter(({ count }) => count > 0);
  const total = active.reduce((sum, { count }) => sum + count, 0);
  const months = weeks.map(({ start }) => month.format(new Date(start)));
  const day = days[chosen];
  const choose = ({ target }) => setChosen(target.dataset.day ? Number(target.dataset.day) : null);

  return (
    <Card>
      <div className="panel-title"><h2>Practice calendar</h2><small>Last {weeks.length} weeks</small></div>
      <ol className="sr-only" aria-label="Days with practice">{active.map(({ date, count }) => <li key={+date}>{full.format(date)}: {interviews(count)}</li>)}</ol>
      {/* A finger that lifts also "leaves", and then the day it chose should stay. */}
      <div className="practice-calendar" aria-hidden="true" onPointerOver={choose} onPointerLeave={event => event.pointerType === 'mouse' && setChosen(null)}>
        {months.map((name, i) => name !== months[i - 1] && <small key={i} style={{ gridArea: `1 / ${i + 2}` }}>{name}</small>)}
        {names.map((name, i) => i % 2 === 0 && <small key={name} style={{ gridArea: `${i + 2} / 1` }}>{name.slice(0, 3)}</small>)}
        {days.map(({ count, week, weekday }, i) => <i key={i} data-day={i} data-count={Math.min(count, 3)} style={{ gridArea: `${weekday + 2} / ${week + 2}` }} />)}
      </div>
      <div className="calendar-foot">
        <p>{day ? <><b>{full.format(day.date)}</b>, {interviews(day.count)}</> : <><b>{interviews(total).replace(/^n/, 'N')}</b> on {active.length} {active.length === 1 ? 'day' : 'days'}</>}</p>
        <p aria-hidden="true">{[1, 2, 3].map(count => <span key={count}><i data-count={count} />{count === 3 ? '3 or more' : count}</span>)}</p>
      </div>
    </Card>
  );
}

'use client';

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowDownRight, ArrowUpRight, ChartLine, Check, Flame, Target, Trophy } from 'lucide-react';
import { CountUp } from '@/components/ui/count-up';
import { Card } from '@/components/ui/PrepCard';
import { EmptyState } from '@/components/ui/empty-state';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { PRACTICE_ZONE } from '@/lib/student-progress';

const goal = 3;
const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const dayLabel = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: PRACTICE_ZONE });

function Trend({ delta, points }) {
  if (!Number.isFinite(delta)) return <small>No earlier week to compare</small>;
  if (delta === 0) return <small>No change this week</small>;
  const Arrow = delta > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <small>
      <span className={delta > 0 ? 'gain' : 'decline'}>
        <Arrow size={15} aria-hidden="true" />{delta > 0 ? '+' : ''}{delta}
        {points && (Math.abs(delta) === 1 ? ' pt' : ' pts')}
      </span> this week
    </small>
  );
}

export function InterviewStats({ total, progress }) {
  const { average, highest, change } = progress;
  const metrics = [
    ['Completed interviews', total, change.completed],
    ['Average score', average, change.average],
    ['Best score', highest, change.highest],
  ];
  return (
    <section className="metric-grid" aria-label="Lifetime interview statistics and changes since Monday">
      {metrics.map(([name, value, delta], index) => (
        <div key={name} className="metric">
          <p>{name}</p>
          <b><CountUp value={value == null ? '—' : index ? value + '%' : value} /></b>
          {value == null ? <small>No scored interviews yet</small> : <Trend delta={delta} points={index > 0} />}
        </div>
      ))}
    </section>
  );
}

export function WeeklyGoal({ week }) {
  if (!week) {
    return (
      <Card>
        <div className="panel-title"><h2>Weekly goal</h2></div>
        <EmptyState compact icon={Target} title="No dated interviews yet"
          description="Your weekly progress will appear when a completion date is available." />
      </Card>
    );
  }
  return (
    <Card className="weekly-goal">
      <div className="panel-title">
        <h2>Weekly goal</h2>
        {week.streak > 0 && <span className="streak"><Flame size={16} aria-hidden="true" />{week.streak}-day streak</span>}
      </div>
      <p><strong>{week.count} of {goal}</strong> interviews this week</p>
      <ProgressBar label="This week’s interview goal" value={Math.round(100 * week.count / goal)} color="var(--voice)" />
      <ol aria-label="Practice days this week">
        {days.map((day, index) => (
          <li key={day} aria-current={index === week.today ? 'date' : undefined}>
            <span className="sr-only">{day}{week.active[index] ? ', practiced' : ', no interviews'}</span>
            <span aria-hidden="true" className={week.active[index] ? 'practised' : ''}>
              {week.active[index] ? <Check size={16} strokeWidth={3} /> : day.slice(0, 1)}
            </span>
          </li>
        ))}
      </ol>
      <small>{week.count >= goal ? <><Trophy size={15} /> Goal reached! Keep practicing.</> : 'Resets every Monday · IST'}</small>
    </Card>
  );
}

function ScoreTip({ active, payload }) {
  const entry = payload?.[0]?.payload;
  if (!active || !entry) return null;
  return (
    <div className="score-tip">
      <strong>{entry.label} · {entry.score}%</strong>
      <p>{entry.role}</p>
    </div>
  );
}

/** `children` sits beside the title, for controls such as a period picker. */
export function ScoreChart({ scores, height = 164, children }) {
  const data = scores.map(point => ({ ...point, label: dayLabel.format(new Date(point.date)) }));
  return (
    <Card className="score-chart">
      <div className="panel-title">
        <h2>Score over time</h2>
        {children || (data.length > 1 && <small>Last {data.length} interviews</small>)}
      </div>
      {data.length < 2 ? (
        <EmptyState compact icon={ChartLine} title={data.length ? 'One more score to see a trend' : 'No scores to plot yet'}
          description="Your score chart starts after two scored interviews." />
      ) : (
        <figure>
          <figcaption className="sr-only">Scores in interview order, oldest to newest</figcaption>
          <ol className="sr-only">
            {data.map(({ label, role, score }, i) => <li key={i}>{label}, {role}, {score}%</li>)}
          </ol>
          <ResponsiveContainer width="100%" height={height} initialDimension={{ width: 320, height }} minWidth={0}>
            <AreaChart data={data} margin={{ top: 10, right: 21, left: 0, bottom: 0 }} title="Interview scores">
              <defs>
                <linearGradient id="student-score-fill" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="var(--voice)" stopOpacity={0.26} />
                  <stop offset="100%" stopColor="var(--voice)" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="var(--rule)" strokeDasharray="4 4" vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={12}
                tick={{ fill: 'var(--copy)', fontSize: 12 }} />
              <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickFormatter={n => n + '%'}
                tickLine={false} axisLine={false} width={46} tick={{ fill: 'var(--copy)', fontSize: 12 }} />
              <Tooltip content={<ScoreTip />} isAnimationActive={false} cursor={{ stroke: 'var(--copy)' }} />
              <Area dataKey="score" type="linear" stroke="var(--voice)" strokeWidth={3} fill="url(#student-score-fill)"
                dot={{ r: 4, fill: 'var(--room)', strokeWidth: 2.5 }} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </figure>
      )}
    </Card>
  );
}

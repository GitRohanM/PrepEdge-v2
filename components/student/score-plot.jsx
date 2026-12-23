import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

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

/** The drawing of ScoreChart in progress-panels.jsx, which loads this file only when it has scores to show. */
export default function ScorePlot({ data, height }) {
  return (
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
  );
}

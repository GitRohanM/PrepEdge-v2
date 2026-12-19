import Link from 'next/link';
import { useState } from 'react';
import { ArrowUpRight, Briefcase, ChartNoAxesColumn, FileQuestion, FileText, Mic, Target, UserCheck, Users } from 'lucide-react';
import { CountUp } from '@/components/ui/count-up';
import { EmptyState } from '@/components/ui/empty-state';
import { dateLabel, Heading, number, percent, useAdminData } from './shared';
import { Person } from './accounts';
import { EventLabel } from './platform';

function Metrics({ items }) {
  return <div className="adm-metrics">
    {items.map(([label, value, Icon, href]) => {
      const content = <>
        <span className="adm-stamp"><Icon size={21} /></span>
        <div><p>{label}</p><strong><CountUp value={value} /></strong></div>
      </>;
      return href ? <Link href={'/admin?tab=' + href} key={label}>{content}</Link> :
        <div key={label}>{content}</div>;
    })}
  </div>;
}

const dayText = (date, options) => new Date(date + 'T12:00:00Z').toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' });
const seriesNames = { users: 'New users', interviews: 'Completed interviews' };

function Trends({ series }) {
  const [active, setActive] = useState(null);
  const [metric, setMetric] = useState('');
  const keys = metric ? [metric] : Object.keys(seriesNames);
  const max = Math.max(0, ...series.flatMap(day => keys.map(k => day[k])));
  const step = Math.max(1, Math.ceil(max / 4));
  const long = series.length > 7;
  const chosen = series[active];

  function moveDay(event, index) {
    const targets = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: series.length - 1 };
    if (!Object.hasOwn(targets, event.key)) return;
    event.preventDefault();
    const next = Math.max(0, Math.min(series.length - 1, targets[event.key]));
    event.currentTarget.parentElement.querySelectorAll('button')[next].focus();
  }
  return <section className="card-base adm-trends">
    <div className="adm-between">
      <h2>Platform activity</h2>
      <select value={metric} aria-label="Chart metric" onChange={event => setMetric(event.target.value)}>
        <option value="">Both metrics</option>
        {Object.entries(seriesNames).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
    </div>
    <div className="adm-legend">{keys.map(key =>
      <span key={key}><i data-kind={key} />{seriesNames[key]}</span>)}</div>
    {max === 0 ? <EmptyState compact icon={ChartNoAxesColumn} title="No activity in this period" description="Choose another metric or date range." /> :
      <div className="adm-chart" data-long={long}>
        <div className="adm-axis" aria-hidden="true">{[4, 3, 2, 1, 0].map(i =>
          <span key={i}>{number(step * i)}</span>)}</div>
        <div className="adm-plot" role="group" aria-label="Daily activity. Use arrow keys to move between days." onMouseLeave={() => setActive(null)}>
          {series.map((day, i) => {
            const label = dayText(day.date, { day: 'numeric', month: 'short' });
            const weekday = dayText(day.date, { weekday: 'short' });
            const summary = keys.map(key => seriesNames[key] + ' ' + number(day[key])).join(', ');
            return <button key={day.date} type="button" aria-label={(long ? '' : weekday + ' ') + label + ', ' + summary}
              tabIndex={i === (active ?? 0) ? 0 : -1} onKeyDown={e => moveDay(e, i)}
              aria-pressed={active === i} onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)}
              onBlur={() => setActive(null)} onClick={() => setActive(i)}>
              {keys.map(key => <i key={key} data-kind={key} style={{ height: day[key] / (step * 4) * 100 + '%' }} />)}
              {(!long || i % 7 === 0) && <span aria-hidden="true">{long ? label : weekday}</span>}
            </button>;
          })}
          {chosen && <div className="adm-tooltip" aria-hidden="true" style={{ left: 'clamp(min(106px, 45%), ' + (active + 0.5) / series.length * 100 + '%, max(55%, 100% - 106px))' }}>
            <b>{dayText(chosen.date, { day: 'numeric', month: 'short' })}</b>
            {keys.map(key => <div key={key}>{seriesNames[key]} · {number(chosen[key])}</div>)}
          </div>}
        </div>
      </div>}
    <div className="adm-chart-total">
      {keys.map(k => <span key={k}><strong>{number(series.reduce((sum, row) => sum + row[k], 0))}</strong> {seriesNames[k].toLowerCase()}</span>)}
    </div>
  </section>;
}

function Distribution({ stats }) {
  const groups = [['Students', stats.students], ['Interviewers', stats.interviewers], ['Companies', stats.companies]];
  const total = stats.totalUsers;
  const portion = count => total ? count / total * 100 : 0;
  return <section className="card-base adm-distribution">
    <h2>Accounts by role</h2>
    {total ? <div className="adm-split">
      <div className="adm-donut" aria-hidden="true" style={{
        '--first': portion(stats.students) + '%', '--second': portion(stats.students + stats.interviewers) + '%',
      }}><div><strong>{number(total)}</strong><small>Users</small></div></div>
      <ul>{groups.map(([label, count]) => <li key={label}>
        <i /><span>{label}</span><strong>{number(count)}</strong><small>{Math.round(portion(count))}%</small>
      </li>)}</ul>
    </div> : <EmptyState compact title="No accounts yet" />}
  </section>;
}

function Queue({ queue, count }) {
  return <section className="card-base adm-queue">
    <div className="adm-between"><h2>Interviewer approvals</h2><b>{number(count)}</b></div>
    {queue.length ? <ul>{queue.map(user => <li key={user._id}>
      <Person user={user} subtitle={user.expertise || 'Expertise not listed'} />
      <small>{dateLabel(user.createdAt)}</small>
    </li>)}</ul> : <EmptyState compact icon={UserCheck} title="All caught up" description="No interviewer profiles are waiting." />}
    <Link className="ink-button small" href="/admin?tab=approvals">Review queue <ArrowUpRight size={16} /></Link>
  </section>;
}

function Recent({ events }) {
  return <section className="card-base adm-recent">
    <div className="adm-between">
      <h2>Recent changes</h2>
      <Link className="adm-link" href="/admin?tab=activity">View log <ArrowUpRight size={15} /></Link>
    </div>
    {events.length ? <ul>{events.map(e => <li className="adm-between" key={e._id}>
      <EventLabel event={e} /><small>{e.actor} · {dateLabel(e.createdAt)}</small>
    </li>)}</ul> : <EmptyState compact title="No changes recorded" description="New admin actions will appear here." />}
  </section>;
}

export function Overview({ analytics = false }) {
  const [days, setDays] = useState('7');
  const state = useAdminData('/api/admin/stats?days=' + days);
  const { stats, period, series, events, queue } = state.data || {};
  const range = series && [series[0], series.at(-1)].map(row => dayText(row.date, { month: 'short', day: 'numeric' })).join(' – ');
  return <>
    <Heading title={analytics ? 'Analytics' : <>Admin <em>overview</em></>} state={state}
      description={analytics ? 'Practice sessions started in the selected period, including today (IST).' : 'Monitor platform activity and review pending interviewers.'}>
      <select aria-label="Activity period" value={days} onChange={e => setDays(e.target.value)}>
        <option value="7">Last 7 days</option><option value="30">Last 30 days</option>
      </select>
    </Heading>
    {state.pending || <>
      <Metrics items={analytics ? [
        ['Participants', number(period.learners), Users],
        ['Sessions started', number(period.started), Mic],
        ['Finished', number(period.finished), UserCheck],
        ['Completion rate', percent(period.completion), Target],
      ] : [
        ['Total users', number(stats.totalUsers), Users, 'users'],
        ['Completed interviews', number(stats.totalSessions), Mic, 'analytics'],
        ['Active jobs', number(stats.activeJobs), Briefcase, 'jobs'],
        ['Live questions', number(stats.totalQuestions), FileQuestion, 'questions'],
      ]} />
      <div className="adm-columns">
        <Trends series={series} />
        {analytics ? <section className="card-base adm-summary">
          <h2>All-time results</h2>
          <p><Target size={20} />Average score <strong>{percent(stats.avgScore)}</strong></p>
          <p><Mic size={20} />Scored interviews <strong>{number(stats.scoredSessions)}</strong></p>
          <p><FileText size={20} />Resumes <strong>{number(stats.totalResumes)}</strong></p>
          <small>The average excludes interviews with no answers. A dash means there is no score yet.</small>
        </section> : <Queue queue={queue} count={stats.pendingCount} />}
        {analytics ? <section className="card-base">
          <h2>Session progress</h2>
          <p className="adm-sub">For interviews started {range} (IST)</p>
          <ul className="adm-progress">
            {[['Completed', period.finished], ['In progress', period.inProgress], ['Abandoned', period.abandoned]].map(([name, value]) =>
              <li key={name}>
                <span>{name}</span>
                <div aria-hidden="true"><i style={{ width: (period.started ? value / period.started * 100 : 0) + '%' }} /></div>
                <strong>{number(value)}</strong>
              </li>)}
          </ul>
          <small>The activity chart also counts interviews started earlier and completed in this period.</small>
        </section> : <Recent events={events} />}
        <Distribution stats={stats} />
      </div>
    </>}
  </>;
}

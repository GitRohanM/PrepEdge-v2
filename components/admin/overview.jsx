import Link from 'next/link';
import { useState } from 'react';
import { ChartNoAxesColumn, UserCheck } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { dateLabel, Heading, number, percent, useAdminData } from './shared';
import { Person } from './accounts';
import { EventLabel } from './platform';

function Metrics({ items }) {
  return <dl className="adm-metrics">{items.map(([label, value, href]) => <div key={label}>
    <dt>{href ? <Link href={'/admin?tab=' + href}>{label}</Link> : label}</dt><dd>{value}</dd>
  </div>)}</dl>;
}

function Shares({ rows, total }) {
  return <ul className="adm-progress">{rows.map(([name, value]) => <li key={name}>
    <span>{name}</span>
    <div aria-hidden="true"><i style={{ width: (total ? value / total * 100 : 0) + '%' }} /></div>
    <strong>{number(value)}</strong>
  </li>)}</ul>;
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
  return <section className="adm-trends">
    <div className="adm-between">
      <h2>Activity by day</h2>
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
            {keys.map(key => <div key={key}>{seriesNames[key]}: {number(chosen[key])}</div>)}
          </div>}
        </div>
      </div>}
    <div className="adm-chart-total">
      {keys.map(k => <span key={k}><strong>{number(series.reduce((sum, row) => sum + row[k], 0))}</strong> {seriesNames[k].toLowerCase()}</span>)}
    </div>
  </section>;
}

function Waiting({ queue, stats }) {
  return <section>
    <h2>Waiting for you</h2>
    <ul className="adm-waiting">
      <li><Link href="/admin?tab=refunds">Refunds to send</Link><b>{number(stats.refunds)}</b></li>
      <li><Link href="/admin?tab=approvals">Approvals</Link><b>{number(stats.pendingCount)}</b></li>
      <li><Link href="/admin?tab=resources">Shared resources</Link><b>{number(stats.pendingResources)}</b></li>
    </ul>
    {queue.length ? <>
      <h3>Waiting longest for approval</h3>
      <ul className="adm-rows">{queue.map(user => <li key={user._id}>
        <Person user={user} subtitle={user.accountType === 'company' ? user.companyName || 'Company' : user.expertise || 'Area not listed'} /><small>{dateLabel(user.createdAt)}</small>
      </li>)}</ul>
    </> : <EmptyState compact icon={UserCheck} title="All caught up" description="Nobody is waiting for approval." />}
  </section>;
}

function Recent({ events }) {
  return <section>
    <h2>Recent changes</h2>
    {events.length ? <ul className="adm-rows">{events.map(event => <li key={event._id}>
      <EventLabel event={event} /><small>{event.actor}, {dateLabel(event.createdAt)}</small>
    </li>)}</ul> : <EmptyState compact title="No changes recorded" description="Changes made by admins appear here." />}
    <Link className="adm-link" href="/admin?tab=activity">See the activity log</Link>
  </section>;
}

export function Overview({ analytics = false }) {
  const [days, setDays] = useState('7');
  const state = useAdminData('/api/admin/stats?days=' + days);
  const { stats, period, series, events, queue } = state.data || {};
  return <>
    <Heading title={analytics ? 'Analytics' : 'Admin'} state={state}
      description={analytics ? 'Interviews started in this period, including today (IST).' : 'What’s happening on PrepEdge, and what needs you.'}>
      <select aria-label="Activity period" value={days} onChange={e => setDays(e.target.value)}>
        <option value="7">Last 7 days</option><option value="30">Last 30 days</option>
      </select>
    </Heading>
    {state.pending || <>
      <Metrics items={analytics ? [
        ['People practicing', number(period.learners)], ['Interviews started', number(period.started)],
        ['Finished', number(period.finished)], ['Completion rate', percent(period.completion)],
      ] : [
        ['Users', number(stats.totalUsers), 'users'], ['Completed interviews', number(stats.totalSessions), 'analytics'],
        ['Active jobs', number(stats.activeJobs), 'jobs'], ['Live questions', number(stats.totalQuestions), 'questions'],
      ]} />
      <div className="adm-columns">
        <Trends series={series} />
        {analytics ? <section>
          <h2>All time</h2>
          <dl className="adm-facts is-large">
            <div><dt>Average score</dt><dd className="adm-score">{percent(stats.avgScore)}</dd></div>
            <div><dt>Scored interviews</dt><dd>{number(stats.scoredSessions)}</dd></div>
            <div><dt>Resumes checked</dt><dd>{number(stats.totalResumes)}</dd></div>
          </dl>
          <p className="adm-sub">Interviews with no answers are not counted in the average.</p>
        </section> : <Waiting queue={queue} stats={stats} />}
        {analytics ? <section>
          <h2>Interviews started in this period</h2>
          <Shares total={period.started} rows={[['Completed', period.finished], ['In progress', period.inProgress], ['Abandoned', period.abandoned]]} />
          <p className="adm-sub">Abandoned means that nobody touched it for two days.</p>
        </section> : <Recent events={events} />}
        <section>
          <h2>Accounts</h2>
          <Shares total={stats.totalUsers} rows={[['Students', stats.students], ['Experts', stats.interviewers], ['Companies', stats.companies]]} />
        </section>
      </div>
    </>}
  </>;
}

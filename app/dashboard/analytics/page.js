'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ChartLine } from 'lucide-react';
import { useWorkspaceUser } from '@/components/layout/DashboardShell';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorCard } from '@/components/ui/error-card';
import { Card } from '@/components/ui/PrepCard';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import { SkillBreakdown } from '@/components/ui/skill-breakdown';
import { FocusNext } from '@/components/student/practice-agenda';
import { InterviewStats, ScoreChart } from '@/components/student/progress-panels';
import { focusSkill, PRACTICE_ZONE } from '@/lib/practice/student-progress';
import { fetchWithSession } from '@/lib/fetch-with-session';
import '../overview.css';
import './analytics.css';

const periods = [[5, 'Last 5'], [10, 'Last 10'], [100, 'All']];
const weekLabel = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: PRACTICE_ZONE });

function Periods({ value, onChange }) {
  return (
    <div className="periods" role="group" aria-label="Interviews to show">
      {periods.map(([count, name]) => <button type="button" key={count} aria-pressed={value === count} onClick={() => onChange(count)}>{name}</button>)}
    </div>
  );
}

function Weeks({ weeks }) {
  const most = Math.max(3, ...weeks.map(week => week.count));
  return (
    <Card>
      <div className="panel-title"><h2>Interviews each week</h2></div>
      <ol className="week-bars">
        {weeks.map(({ start, count }, i) => {
          const label = i === weeks.length - 1 ? 'This week' : weekLabel.format(new Date(start));
          return (
            <li key={start}>
              <span className="sr-only">{i === weeks.length - 1 ? label : 'Week of ' + label}: </span>
              <b>{count}</b><i style={{ height: (count / most) * 120 + 'px' }} /><small aria-hidden="true">{label}</small>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

function Roles({ roles }) {
  return (
    <Card>
      <div className="panel-title"><h2>Average by role</h2></div>
      {!roles.length && <EmptyState compact title="No scores by role yet" />}
      <ul className="role-scores">
        {roles.map(({ role, attempts, avgScore, bestScore }) => (
          <li key={role}>
            <span><b>{role}</b>{attempts} {attempts === 1 ? 'interview' : 'interviews'}{attempts > 1 && ', best ' + bestScore + '%'}</span>
            <strong>{avgScore}%</strong>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default function AnalyticsPage() {
  const user = useWorkspaceUser();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [period, setPeriod] = useState(10);

  useEffect(() => {
    const controller = new AbortController();
    fetchWithSession('/api/analytics/overview', { credentials: 'include', signal: controller.signal })
      .then(response => response.json())
      .then(result => {
        if (controller.signal.aborted) return;
        if (result.success && result.studentProgress) setData(result);
        else setFailed(true);
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [attempt]);

  const progress = data?.studentProgress;
  const focus = focusSkill(progress?.dimensions);
  const passRate = data?.stats.passRate;
  const estimated = data?.stats.estimatedSessions;

  return (
    <div className="overview student-overview analytics-page">
      <header>
        <h1>Analytics</h1>
        {progress && progress.average !== null && <p>You average {progress.average}% across your scored interviews{Number.isFinite(passRate) && <>, and {passRate}% of them reached the pass mark of 60</>}.</p>}
        {estimated > 0 && <p>{estimated} {estimated === 1 ? 'interview includes' : 'interviews include'} basic estimates, because AI scoring was unavailable. They are left out of the average you can share with companies.</p>}
      </header>
      {failed ? <ErrorCard message="We couldn’t load your analytics." onRetry={() => { setFailed(false); setAttempt(n => n + 1); }} />
        : !data ? <SkeletonCard label="Loading your analytics" />
        : !data.stats.totalSessions ? (
          <EmptyState icon={ChartLine} title="Your progress starts with one interview" description="Finish a mock interview to see your scores, skills and weekly practice here.">
            <Link href="/dashboard/interview" className="ink-button small">Set up an interview</Link>
          </EmptyState>
        ) : <>
          <ScoreChart scores={(data.scoreTrend || []).slice(-period)} height={260}><Periods value={period} onChange={setPeriod} /></ScoreChart>
          <InterviewStats total={data.stats.totalSessions} progress={progress} />
          <div className="practice-pair">
            <Card><div className="panel-title"><h2>Skill breakdown</h2></div><SkillBreakdown dimensions={progress.dimensions} /></Card>
            <FocusNext skill={focus} role={user?.role || data.recentSessions?.[0]?.role} />
          </div>
          <div className="practice-pair">
            <Weeks weeks={progress.weeks || []} />
            <Roles roles={data.rolePerformance || []} />
          </div>
        </>}
    </div>
  );
}

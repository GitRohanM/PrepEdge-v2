'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ChartColumn, CheckCheck, FileSearch, History, Lightbulb, MessagesSquare, Mic, Target } from 'lucide-react';
import { useWorkspaceUser } from '@/components/layout/DashboardShell';
import { ErrorCard } from '@/components/ui/error-card';
import { Card } from '@/components/ui/PrepCard';

const skills = [
  ['communicationClarity', 'Communication', '#9358ef'],
  ['conceptUnderstanding', 'Technical ability', '#42bd88'],
  ['problemSolvingApproach', 'Problem solving', '#ffbb33'],
];

const shortcuts = [
  ['/dashboard/resume', FileSearch, 'Analyze a resume', '#ffdf84'],
  ['/dashboard/coach', MessagesSquare, 'Ask your AI coach', '#b2efc9'],
  ['/dashboard/study-plan', Lightbulb, 'View study plan', '#dbbaff'],
];

export default function DashboardPage() {
  const user = useWorkspaceUser();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/analytics/overview', { signal: controller.signal })
      .then(r => r.json())
      .then(result => result.success ? setData(result) : setFailed(true))
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [attempt]);

  const { stats, dimensions, recentSessions = [] } = data || {};
  const hasSessions = !!stats?.totalSessions;
  const firstName = user?.name?.trim().split(' ')[0];
  const metrics = [
    [CheckCheck, 'Completed interviews', stats?.totalSessions ?? 0, '#b0edc9'],
    [Target, 'Average score', hasSessions ? Math.round(stats.avgScore) + '%' : '—', '#dbbaff'],
    [ChartColumn, 'Best score', hasSessions ? stats.bestScore + '%' : '—', '#ffdc73'],
  ];

  return (
    <div className="overview">
      <section className="welcome-panel">
        <div>
          <span className="kicker">Your practice space</span>
          <h1>Welcome{hasSessions && ' back'}{firstName && <>, <em>{firstName}</em></>}!</h1>
          <p>{!data ? 'Choose a role and set up your next practice round.' : hasSessions ? 'Pick a role for your next round or revisit your latest feedback.' : 'Choose a role and start your first practice interview.'}</p>
          <Link className="ink-button small" href="/dashboard/interview"><Mic size={17} /> Start mock interview <ArrowRight size={17} /></Link>
        </div>
        <Image src="/landing/interview-coach.webp" alt="" width={260} height={208} unoptimized />
      </section>
      {failed ? <ErrorCard message="We couldn’t load your progress." onRetry={() => { setFailed(false); setAttempt(attempt + 1); }} /> : (
        <>
          <section className="metric-grid" aria-label="Interview statistics" aria-busy={!data}>
            {metrics.map(([Icon, name, value, color]) => (
              <Card key={name} className="metric">
                <span className="sticker" style={{ background: color }}><Icon size={22} /></span>
                <div><p>{name}</p><b>{data ? value : '…'}</b></div>
              </Card>
            ))}
          </section>
          <div className="progress-columns">
            <Card>
              <div className="panel-title"><h2>Skill breakdown</h2><Link href="/dashboard/analytics">Analytics <ArrowRight size={15}/></Link></div>
              {skills.map(([key, name, color]) => {
                const score = dimensions?.[key] ?? 0;
                return <div className="skill-meter" key={key}>
                  <div>{name}<b>{hasSessions ? score + '%' : '—'}</b></div>
                  <div><span style={{ width: score + '%', background: color }} /></div>
                </div>;
              })}
            </Card>
            <Card>
              <div className="panel-title"><h2>Recent interviews</h2><Link href="/dashboard/history">History <ArrowRight size={15}/></Link></div>
              {!data ? <p role="status">Loading interviews…</p> : !recentSessions.length ?
                <div className="history-empty"><History size={30} /><p>Your completed interviews and scores will appear here.</p></div> :
                recentSessions.slice(0, 3).map(item => (
                  <div className="recent-session" key={item._id}>
                    <div><b>{item.role}</b><small>{new Date(item.completedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} · {item.difficulty}</small></div>
                    <strong>{item.avgScore ?? 0}%</strong>
                  </div>
                ))}
            </Card>
          </div>
        </>
      )}
      <nav className="overview-actions" aria-label="Practice tools">
        {shortcuts.map(([href, Icon, label, color]) => (
          <Link key={href} href={href}><span style={{ background: color }}><Icon size={18}/></span>{label}<ArrowRight size={17}/></Link>
        ))}
      </nav>
    </div>
  );
}
